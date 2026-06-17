# Architecture Notes — Quick Summarizer v2.0

## Stack Decisions

### Frontend: React 18 + CSS Modules
CSS Modules chosen over Tailwind for precise, portable styling with zero class-name collisions. 
Each component owns its styles — no global purge concerns, no configuration overhead.

### Backend: Flask (not FastAPI)
Flask chosen for its maturity, Blueprints-based modular routing, and the flask-jwt-extended 
ecosystem. FastAPI is equivalent for this scale; Flask has wider hosting compatibility.

### Database: MongoDB
Summaries have heterogeneous metadata (YouTube has video IDs, PDFs have filenames, URLs have domains).
MongoDB's document model fits this naturally without migrations.

### AI: Google Gemini 1.5 Flash
Best cost/performance ratio for summarization tasks. Flash is fast and cheap for the chunked-text 
processing pattern used here. Can swap model string in .env to upgrade to Pro.

### Auth: JWT (stateless)
No session storage needed. JWT is decoded client-side for user info; verified server-side on 
protected routes. Tokens expire in 24h. Simple and scalable.

## Key Patterns

### Optional Auth on Summarize Routes
`/api/summarize/*` endpoints work without a token. If a token is present, the summary is saved 
to the user's history. This reduces friction for unauthenticated visitors while still providing 
value to registered users.

### Text Chunking
Long documents are tokenized with GPT-2 tokenizer (as a proxy for Gemini's token counting) and 
split into 4000-token chunks. Each chunk is summarized independently, then results are joined. 
This prevents hitting the model's context limit for book-length PDFs.

### Multi-stage AI
Each summarization call makes 3 Gemini requests:
1. Summary generation
2. Keyword extraction (structured JSON)
3. Key insights (structured JSON)

This keeps prompts focused and improves output quality vs. a single mega-prompt.

### AI Chat — context grounding without storing source text
The chat feature answers questions using only the summary, keywords, and
insights already stored on the document — not the original transcript/PDF
text, which is deliberately never persisted. This keeps documents small and
avoids re-processing large source material on every chat message. The
tradeoff is that chat answers are only as good as the summary's coverage of
the original content; a detail omitted from the summary genuinely isn't
available to answer questions about.

Conversation history is capped at 20 messages per summary (trimmed from the
oldest end) to keep documents bounded in size even after a long back-and-forth.

### PDF export — generated server-side, not in the browser
PDF generation happens in Flask via ReportLab rather than in the browser via
a JS PDF library. This keeps the frontend bundle smaller and produces a more
consistent, print-quality layout than canvas-based browser PDF generation
typically achieves. The tradeoff is one extra round-trip to the server, which
is negligible for a one-off export action.

### Rate limiting — IP-based, in-memory by default
Flask-Limiter is keyed by remote IP rather than user ID, since the
summarize endpoints support both authenticated and guest usage — IP is the
only identifier guaranteed to exist on every request. In-memory storage is
the default (fine for a single-process deployment); production deployments
running multiple instances should point `RATELIMIT_STORAGE_URI` at a shared
Redis instance so limits are enforced consistently across all of them.
