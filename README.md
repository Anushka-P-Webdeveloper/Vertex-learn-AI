# Vertex Learn AI (LMS-AI)

A clean, PRD-scoped full-stack **Learning Management System with a course-grounded AI Tutor**, built for Vertexon Learning Technologies (PRD v1.0).

## Features

- **3 Role-Based Workspaces**:
  - **Student**: Course catalog, enrollments, video player, notes & bookmarks, progress tracking, certificates, streaks, badges, auto-graded quizzes, flashcards, personalized study plans, forum, and recommendations.
  - **Instructor**: Course creation studio, module & lecture management (auto-chunks transcripts for RAG), AI draft quiz generator, and per-lecture completion analytics.
  - **Admin**: Course approval/rejection queue, user role & suspension management, platform overview metrics, and flagged post moderation.
- **Course-Grounded AI Tutor (RAG)**:
  - Works out of the box with a deterministic transcript-grounded retrieval engine citing exact lecture titles and timestamps.
  - Optional LLM enhancement when `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` is configured (or via the included FastAPI `ai-service`).
- **Modern UI**: Next.js 15 App Router, React 19, Tailwind CSS v4, dark/light theme toggle.

## Project Structure

```
vertex-learn-ai/
├── backend/       # Node.js + Express + Prisma + PostgreSQL (+ optional Redis)
├── ai-service/    # Python FastAPI RAG & AI Tutor microservice
├── frontend/      # Next.js 15 App Router + React 19 + Tailwind CSS v4
├── infra/         # Docker Compose (pgvector Postgres, Redis, services)
├── docs/          # Architecture diagram & notes
└── netlify.toml   # Root Netlify config for Next.js frontend
```

## Demo Credentials

After running the seed script (`npm run seed` in `backend/`), all demo accounts use password `demopassword` (or `SEED_PASSWORD` from `.env`):

| Role | Email |
| --- | --- |
| Student | `student@vertex.test` |
| Instructor | `instructor@vertex.test` |
| Admin | `admin@vertex.test` |

## Local Quick Start

### Option 1: Docker Compose
```bash
cp .env.example .env
docker compose -f infra/docker-compose.yml up --build
```

### Option 2: Manual Development
1. **Backend**
   ```bash
   cd backend
   npm install
   npx prisma db push
   npm run seed
   npm run dev   # http://localhost:4000 (API docs: /api/docs, Health: /health)
   ```
2. **AI Service (optional)**
   ```bash
   cd ai-service
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev   # http://localhost:3000
   ```

## Deployment Guide

- **Frontend (Netlify)**: Connect the repo; the root `netlify.toml` builds `frontend/` automatically. Set `NEXT_PUBLIC_API_URL` to your Render backend URL.
- **Backend (Render)**: Create a Web Service (Docker) with `Root Directory` = `backend`, `DATABASE_URL` (PostgreSQL), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_ORIGIN`.
- **Database migrations & seed**: Run `npx prisma db push && node dist/seed.js` against your production database.

## Out of Scope (per PRD Section 3.2)

No live video conferencing/whiteboard, payment gateway/subscription billing, native mobile apps, full i18n translations, offline sync, or AI plagiarism engine.
