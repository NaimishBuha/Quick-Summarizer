import re
import json
import requests
from typing import List
from bs4 import BeautifulSoup
from youtube_transcript_api import YouTubeTranscriptApi
import tiktoken
import google.generativeai as genai

# ── Tokenizer (lightweight, no torch needed) ──────────────────────────────────
_tokenizer = tiktoken.get_encoding("cl100k_base")

LENGTH_PROMPTS = {
    "short":    "Provide a concise 2-3 sentence summary",
    "medium":   "Provide a clear summary in 1-2 paragraphs",
    "detailed": "Provide a comprehensive, detailed summary covering all key points",
    "bullets":  "Provide a summary as bullet points, each starting with •",
}

MODE_TEMPLATES = {
    "general":   "{inst} of the following content:\n\n{text}\n\nSummary:",
    "blog":      "{inst} suitable for a blog post audience:\n\n{text}\n\nBlog Summary:",
    "executive": "{inst} as an executive summary focusing on key decisions and outcomes:\n\n{text}\n\nExecutive Summary:",
    "study":     "{inst} as study notes with key concepts, definitions, and important points:\n\n{text}\n\nStudy Notes:",
    "meeting":   "{inst} as meeting notes with action items and decisions:\n\n{text}\n\nMeeting Notes:",
    "research":  "{inst} as a research paper summary with methodology, findings, and conclusions:\n\n{text}\n\nResearch Summary:",
}

_model_cache = {}


def _get_model():
    """Lazy-initialise Gemini so API key is read after app/env is loaded.
    Cached after first call so we don't re-configure on every request."""
    from config.settings import Config
    if not Config.GOOGLE_API_KEY:
        raise RuntimeError(
            "GOOGLE_API_KEY is not set. Add it to backend/.env before summarizing."
        )
    cache_key = Config.GEMINI_MODEL
    if cache_key not in _model_cache:
        genai.configure(api_key=Config.GOOGLE_API_KEY)
        _model_cache[cache_key] = genai.GenerativeModel(Config.GEMINI_MODEL)
    return _model_cache[cache_key]


def _extract_text(response) -> str:
    """Safely pull text out of a Gemini response.

    response.text raises ValueError/IndexError if the prompt was blocked by
    safety filters or returned zero candidates — this never raises, it
    degrades to an empty string so the pipeline can keep going."""
    try:
        candidates = getattr(response, "candidates", None)
        if not candidates:
            return ""
        candidate = candidates[0]
        finish_reason = getattr(candidate, "finish_reason", None)
        # 1 == STOP in the genai enum; anything else (SAFETY, RECITATION, etc.)
        # means there may be no usable text.
        content = getattr(candidate, "content", None)
        parts = getattr(content, "parts", None) if content else None
        if not parts:
            return ""
        return "".join(getattr(p, "text", "") for p in parts).strip()
    except Exception:
        return ""


def get_youtube_transcript(url: str) -> str:
    patterns = [
        r"(?:v=|youtu\.be/)([A-Za-z0-9_-]{11})",
        r"shorts/([A-Za-z0-9_-]{11})",
    ]
    video_id = None
    for pattern in patterns:
        m = re.search(pattern, url)
        if m:
            video_id = m.group(1)
            break
    if not video_id:
        raise ValueError("Invalid YouTube URL — could not extract video ID")

    # Try preferred languages directly first (fast path)
    try:
        entries = YouTubeTranscriptApi.get_transcript(video_id, languages=["en", "hi", "gu"])
        return " ".join(entry["text"] for entry in entries)
    except Exception:
        pass

    # Fall back to whatever transcript is actually available, using only the
    # public iteration API (no reliance on private attributes that could
    # change between library versions).
    try:
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
        for transcript in transcript_list:
            try:
                entries = transcript.fetch()
                if entries:
                    return " ".join(entry["text"] for entry in entries)
            except Exception:
                continue
    except Exception as e:
        raise ValueError(
            "No transcript is available for this video. It may have captions "
            "disabled, be private, or be region-restricted."
        ) from e

    raise ValueError("No transcript could be retrieved for this video.")


def extract_url_content(url: str) -> str:
    headers = {"User-Agent": "Mozilla/5.0 (compatible; QuickSummarizer/2.0)"}
    resp = requests.get(url, headers=headers, timeout=15)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
        tag.decompose()
    text = soup.get_text(separator=" ", strip=True)
    return re.sub(r"\s+", " ", text)[:50_000]


def chunk_text(text: str, max_tokens: int = 4000) -> List[str]:
    text = (text or "").strip()
    if not text:
        return []
    tokens = _tokenizer.encode(text)
    chunks = [
        _tokenizer.decode(tokens[i : i + max_tokens])
        for i in range(0, len(tokens), max_tokens)
    ]
    return chunks or [text]


def _safe_json_parse(raw: str) -> list:
    """Strip markdown fences and parse JSON array. Never raises."""
    if not raw:
        return []
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        result = json.loads(cleaned)
        return result if isinstance(result, list) else []
    except Exception:
        return []


def _generate_safe(model, prompt: str) -> str:
    """Call Gemini and never let safety blocks / empty responses propagate
    as unhandled exceptions up the call stack."""
    try:
        response = model.generate_content(prompt)
        return _extract_text(response)
    except Exception:
        return ""


def generate_summary(text: str, length: str = "medium", mode: str = "general") -> dict:
    text = (text or "").strip()
    if not text:
        raise ValueError("No content available to summarize.")

    model = _get_model()
    instruction = LENGTH_PROMPTS.get(length, LENGTH_PROMPTS["medium"])
    template = MODE_TEMPLATES.get(mode, MODE_TEMPLATES["general"])

    chunks = chunk_text(text)
    summaries: List[str] = []
    for chunk in chunks:
        prompt = template.format(inst=instruction, text=chunk)
        piece = _generate_safe(model, prompt)
        if piece:
            summaries.append(piece)

    combined = " ".join(summaries).strip()
    if not combined:
        raise RuntimeError(
            "The AI model did not return a usable summary for this content. "
            "It may have been blocked by content safety filters — try a "
            "different source."
        )

    # Keywords (best-effort — failure here should never break the whole request)
    kw_text = _generate_safe(
        model,
        "Extract 8-12 key topics/keywords from this text. "
        f"Return ONLY a valid JSON array of strings, no markdown, no explanation:\n{combined[:3000]}",
    )
    keywords = _safe_json_parse(kw_text)

    # Insights (best-effort)
    ins_text = _generate_safe(
        model,
        "List 3-5 key insights from this text. "
        f"Return ONLY a valid JSON array of strings, no markdown, no explanation:\n{combined[:3000]}",
    )
    insights = _safe_json_parse(ins_text)

    # Stats
    word_count     = len(combined.split())
    original_words = len(text.split())
    reading_time   = max(1, round(word_count / 200))
    compression    = max(0, round((1 - word_count / max(original_words, 1)) * 100))

    return {
        "summary": combined,
        "keywords": keywords,
        "insights": insights,
        "stats": {
            "word_count": word_count,
            "reading_time_minutes": reading_time,
            "compression_percent": compression,
            "original_words": original_words,
        },
    }
