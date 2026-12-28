import math
import os
import re
from typing import Dict, List, Optional

import httpx

STOPWORDS = {
    "the", "is", "in", "at", "of", "a", "an", "and", "or", "to", "for", "on",
    "with", "as", "by", "that", "this", "what", "why", "how", "does", "do",
    "are", "be", "it", "from", "can", "about",
}


def tokenize(text: str) -> List[str]:
    clean = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    return [w for w in clean.split() if len(w) > 2 and w not in STOPWORDS]


def chunk_text(text: str, max_chars: int = 420) -> List[Dict]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    chunks: List[Dict] = []
    buf = ""
    idx = 0
    for s in sentences:
        if buf and len(buf) + len(s) + 1 > max_chars:
            chunks.append({"text": buf.strip(), "timestamp_seconds": idx * 45})
            buf = s
            idx += 1
        else:
            buf = f"{buf} {s}".strip()
    if buf.strip():
        chunks.append({"text": buf.strip(), "timestamp_seconds": idx * 45})
    return chunks


def retrieve_top_chunks(query: str, chunks: List[Dict], k: int = 3) -> List[Dict]:
    q_tokens = set(tokenize(query))
    scored = []
    for c in chunks:
        c_tokens = tokenize(c.get("text", ""))
        hits = sum(1 for t in c_tokens if t in q_tokens)
        score = hits / math.sqrt(max(1, len(c_tokens)))
        scored.append((score, c))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [item[1] for item in scored[:k]]


def summarize_sentences(title: str, transcript: str, limit: int = 5) -> List[str]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", transcript.strip()) if len(s.strip()) > 20]
    if not sentences:
        return [f"Core concepts introduced in {title}."]
    return sentences[:limit]


async def call_llm_optional(prompt: str) -> Optional[str]:
    anthropic_key = os.getenv("ANTHROPIC_API_KEY")
    if anthropic_key:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    "https://api.anthropic.com/v1/messages",
                    headers={
                        "x-api-key": anthropic_key,
                        "anthropic-version": "2023-06-01",
                        "content-type": "application/json",
                    },
                    json={
                        "model": "claude-3-5-haiku-latest",
                        "max_tokens": 500,
                        "messages": [{"role": "user", "content": prompt}],
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    content = data.get("content", [])
                    if content and content[0].get("text"):
                        return content[0]["text"]
        except Exception:
            return None

    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {openai_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [{"role": "user", "content": prompt}],
                        "max_tokens": 500,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    return data["choices"][0]["message"]["content"]
        except Exception:
            return None

    return None
