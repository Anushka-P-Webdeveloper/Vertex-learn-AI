# Vertex Learn AI — Architecture

```mermaid
flowchart LR
  User["Browser (Student / Instructor / Admin)"] --> FE["Next.js 15 Frontend (Netlify)"]
  FE -->|"REST + JWT (/api/v1)"| BE["Express + Prisma API (Render)"]
  BE --> DB["PostgreSQL (Courses, Users, Chunks, Quizzes)"]
  BE -.-> Redis["Redis (Optional Cache)"]
  BE -.-> AI["FastAPI AI Service (Optional LLM + RAG)"]
  BE --> RAG["Built-in Grounded RAG Fallback"]
```

## Grounded AI Tutor Flow

1. When an instructor adds a lecture with a `transcript`, the backend automatically splits it into timestamped `DocumentChunk` rows linked to `courseId` and `lectureId`.
2. When a student asks a question in `AiTutorPanel`, the backend retrieves the top matching chunks scoped strictly to that `courseId`.
3. If an external LLM key (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`) or `ai-service` is configured, it synthesizes an answer using only those excerpts. Otherwise, the deterministic grounded fallback formats the matching excerpts directly with lecture titles and timestamps.
