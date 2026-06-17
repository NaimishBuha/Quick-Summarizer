"""AI Chat With Summary — lets a user ask follow-up questions about a
specific summary, grounded only in that summary's content (and the
original extracted text isn't stored, so the model reasons from the
summary/keywords/insights already on the document).

Chat history is persisted as a capped array on the summary document so a
user can leave and resume the conversation later — this is what makes the
feature feel like a real product feature rather than a stateless demo."""

from typing import List

MAX_HISTORY_MESSAGES = 20  # cap stored turns to keep documents small
MAX_CONTEXT_MESSAGES = 8   # only replay the most recent turns into the prompt


def build_chat_prompt(summary_doc: dict, conversation: List[dict], question: str) -> str:
    """Construct a grounded prompt instructing the model to answer only
    from the summary's content, with light conversational memory."""
    summary_text = summary_doc.get("summary", "")
    keywords = summary_doc.get("keywords") or []
    insights = summary_doc.get("insights") or []

    context_parts = [f"SUMMARY:\n{summary_text}"]
    if keywords:
        context_parts.append(f"KEYWORDS: {', '.join(keywords)}")
    if insights:
        insight_lines = "\n".join(f"- {i}" for i in insights)
        context_parts.append(f"KEY INSIGHTS:\n{insight_lines}")
    context_block = "\n\n".join(context_parts)

    history_lines = []
    for turn in conversation[-MAX_CONTEXT_MESSAGES:]:
        role = "User" if turn.get("role") == "user" else "Assistant"
        history_lines.append(f"{role}: {turn.get('content', '')}")
    history_block = "\n".join(history_lines)

    prompt = (
        "You are answering questions about a specific piece of content based "
        "ONLY on the summary information below. If the answer cannot be "
        "determined from this information, say so clearly rather than "
        "guessing or inventing details.\n\n"
        f"{context_block}\n\n"
    )
    if history_block:
        prompt += f"CONVERSATION SO FAR:\n{history_block}\n\n"
    prompt += f"User: {question}\nAssistant:"

    return prompt


def trim_conversation(conversation: List[dict]) -> List[dict]:
    """Keep only the most recent MAX_HISTORY_MESSAGES turns to prevent the
    stored document from growing unbounded over a long chat session."""
    if len(conversation) <= MAX_HISTORY_MESSAGES:
        return conversation
    return conversation[-MAX_HISTORY_MESSAGES:]
