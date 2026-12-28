from typing import Any, Dict, List, Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field

from app.rag import call_llm_optional, retrieve_top_chunks, summarize_sentences

app = FastAPI(title="Vertex Learn AI Tutor Service", version="1.0.0")


class ChunkInput(BaseModel):
    lecture_id: str
    lecture_title: str
    text: str
    timestamp_seconds: int = 0


class ChatRequest(BaseModel):
    question: str
    mode: str = "intermediate"
    chunks: List[ChunkInput] = Field(default_factory=list)


class SummarizeRequest(BaseModel):
    title: str
    transcript: str


class GenerateQuizRequest(BaseModel):
    title: str
    transcript: str
    num_questions: int = 3


class FlashcardsRequest(BaseModel):
    module_title: str
    text: str


class StudyPlanRequest(BaseModel):
    course_title: str
    weak_topics: List[str] = Field(default_factory=list)
    modules: List[str] = Field(default_factory=list)


@app.get("/health")
async def health() -> Dict[str, str]:
    return {"status": "ok", "service": "vertex-learn-ai-tutor"}


@app.post("/chat")
async def chat(req: ChatRequest) -> Dict[str, Any]:
    raw = [c.model_dump() for c in req.chunks]
    top = retrieve_top_chunks(req.question, raw, k=3)
    citations = [
        {
            "lecture_id": c["lecture_id"],
            "lecture_title": c["lecture_title"],
            "timestamp_seconds": c["timestamp_seconds"],
            "excerpt": c["text"][:140],
        }
        for c in top
    ]

    if not top:
        return {
            "answer": "I could not find relevant lecture material for this question yet.",
            "citations": [],
            "mode": req.mode,
            "grounded": False,
        }

    context = "\n".join(
        f"[{c['lecture_title']} @ {c['timestamp_seconds']}s] {c['text']}" for c in top
    )
    prompt = (
        f"You are Vertex Learn AI Tutor ({req.mode} level). "
        f"Answer strictly using the course excerpts below and cite lecture titles.\n\n"
        f"Excerpts:\n{context}\n\nQuestion: {req.question}"
    )
    llm_reply: Optional[str] = await call_llm_optional(prompt)

    if not llm_reply:
        prefix = (
            "In simple terms"
            if req.mode == "beginner"
            else "From a technical perspective"
            if req.mode == "advanced"
            else "Based on the course lectures"
        )
        lines = [
            f"{i + 1}. **{c['lecture_title']}** ({c['timestamp_seconds'] // 60}:{c['timestamp_seconds'] % 60:02d}): {c['text']}"
            for i, c in enumerate(top)
        ]
        llm_reply = f"{prefix}, here is what the course covers:\n\n" + "\n".join(lines)

    return {"answer": llm_reply, "citations": citations, "mode": req.mode, "grounded": True}


@app.post("/summarize")
async def summarize(req: SummarizeRequest) -> Dict[str, Any]:
    bullets = summarize_sentences(req.title, req.transcript, limit=5)
    return {"title": req.title, "summary_bullets": bullets}


@app.post("/generate-quiz")
async def generate_quiz(req: GenerateQuizRequest) -> Dict[str, Any]:
    points = summarize_sentences(req.title, req.transcript, limit=max(1, req.num_questions))
    questions = [
        {
            "question_text": f"Which statement best reflects key concept #{i + 1} from '{req.title}'?",
            "question_type": "mcq",
            "options": [
                {"option_text": p[:120], "is_correct": True},
                {"option_text": f"This topic is unrelated to {req.title}.", "is_correct": False},
                {"option_text": "It applies only outside software or science.", "is_correct": False},
                {"option_text": "It eliminates all need for practice.", "is_correct": False},
            ],
        }
        for i, p in enumerate(points)
    ]
    return {"title": f"AI Draft Quiz: {req.title}", "approved": False, "questions": questions}


@app.post("/flashcards")
async def flashcards(req: FlashcardsRequest) -> Dict[str, Any]:
    points = summarize_sentences(req.module_title, req.text, limit=4)
    cards = [
        {"question": f"Key takeaway #{i + 1} in {req.module_title}?", "answer": p}
        for i, p in enumerate(points)
    ]
    return {"module_title": req.module_title, "flashcards": cards}


@app.post("/study-plan")
async def study_plan(req: StudyPlanRequest) -> Dict[str, Any]:
    days = [
        {
            "day": i + 1,
            "module": mod,
            "priority": "High (review weak topic)" if mod in req.weak_topics else "Normal",
            "estimated_minutes": 30 if mod in req.weak_topics else 20,
        }
        for i, mod in enumerate(req.modules[:7])
    ]
    return {"course_title": req.course_title, "focus_topics": req.weak_topics, "days": days}
