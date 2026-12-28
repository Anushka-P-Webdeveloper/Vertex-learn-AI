import { Router } from 'express';
import { z } from 'zod';
import { Difficulty } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole, AuthRequest } from '../lib/auth';
import {
  retrieveTopChunks,
  buildGroundedReply,
  callLlmIfConfigured,
  summarizeText,
  generateQuizDraftFromText,
  generateFlashcardsFromText,
} from '../lib/rag';

const router = Router();

router.post('/ai/chat/sessions', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    courseId: z.string().uuid(),
    mode: z.nativeEnum(Difficulty).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const existing = await prisma.aiChatSession.findFirst({
    where: { userId: req.user!.sub, courseId: parsed.data.courseId },
    orderBy: { createdAt: 'desc' },
  });
  if (existing) {
    return res.json(existing);
  }
  const session = await prisma.aiChatSession.create({
    data: {
      userId: req.user!.sub,
      courseId: parsed.data.courseId,
      mode: parsed.data.mode || Difficulty.intermediate,
    },
  });
  return res.status(201).json(session);
});

router.get('/ai/chat/sessions/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  const session = await prisma.aiChatSession.findUnique({ where: { id: req.params.id } });
  if (!session || session.userId !== req.user!.sub) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Chat session not found' } });
  }
  const messages = await prisma.aiChatMessage.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: 'asc' },
  });
  return res.json({ session, messages });
});

router.put('/ai/chat/sessions/:id/mode', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({ mode: z.nativeEnum(Difficulty) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const session = await prisma.aiChatSession.findUnique({ where: { id: req.params.id } });
  if (!session || session.userId !== req.user!.sub) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Chat session not found' } });
  }
  const updated = await prisma.aiChatSession.update({
    where: { id: session.id },
    data: { mode: parsed.data.mode },
  });
  return res.json(updated);
});

router.post('/ai/chat/sessions/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({ content: z.string().min(1).max(2000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const session = await prisma.aiChatSession.findUnique({ where: { id: req.params.id } });
  if (!session || session.userId !== req.user!.sub) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Chat session not found' } });
  }

  const userMsg = await prisma.aiChatMessage.create({
    data: { sessionId: session.id, sender: 'user', content: parsed.data.content },
  });

  const rawChunks = await prisma.documentChunk.findMany({
    where: { courseId: session.courseId },
    include: { lecture: { select: { title: true } } },
    take: 200,
  });

  const top = retrieveTopChunks(
    parsed.data.content,
    rawChunks.map((c) => ({
      id: c.id,
      lectureId: c.lectureId,
      lectureTitle: c.lecture.title,
      chunkText: c.chunkText,
      timestampSeconds: c.timestampSeconds,
    })),
    3,
  );

  const sourceLectureIds = Array.from(new Set(top.map((c) => c.lectureId)));
  const contextText = top.map((c) => `[${c.lectureTitle} @ ${c.timestampSeconds}s] ${c.chunkText}`).join('\n');
  const llmPrompt = `You are Vertex Learn AI Tutor (${session.mode} level). Answer using ONLY the course excerpts below and cite lecture titles.\n\nExcerpts:\n${contextText}\n\nQuestion: ${parsed.data.content}`;
  const llmAnswer = top.length ? await callLlmIfConfigured(llmPrompt) : null;
  const replyContent = llmAnswer || buildGroundedReply(parsed.data.content, session.mode, top);

  const aiMsg = await prisma.aiChatMessage.create({
    data: {
      sessionId: session.id,
      sender: 'ai',
      content: replyContent,
      sourceLectureIds,
    },
  });

  const citations = top.map((c) => ({
    lectureId: c.lectureId,
    lectureTitle: c.lectureTitle,
    timestampSeconds: c.timestampSeconds,
    excerpt: c.chunkText.slice(0, 140),
  }));

  return res.status(201).json({ userMessage: userMsg, assistantMessage: aiMsg, citations });
});

router.post('/ai/lectures/:id/summarize', requireAuth, async (req: AuthRequest, res) => {
  const lecture = await prisma.lecture.findUnique({ where: { id: req.params.id } });
  if (!lecture) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Lecture not found' } });
  }
  const bullets = summarizeText(lecture.title, lecture.transcript || '');
  return res.json({
    lectureId: lecture.id,
    title: lecture.title,
    summaryBullets: bullets,
    summary: bullets.map((b) => `• ${b}`).join('\n'),
  });
});

router.post('/ai/lectures/:id/generate-quiz', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const lecture = await prisma.lecture.findUnique({
    where: { id: req.params.id },
    include: { module: true },
  });
  if (!lecture) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Lecture not found' } });
  }
  const existingQuiz = await prisma.quiz.findFirst({
    where: {
      OR: [
        { generatedFromLectureId: lecture.id },
        { moduleId: lecture.moduleId, title: `AI Draft Quiz: ${lecture.title}` },
      ],
    },
  });
  if (existingQuiz) {
    return res.status(409).json({
      error: {
        code: 'QUIZ_ALREADY_EXISTS',
        message: existingQuiz.approved
          ? `A quiz already exists for "${lecture.title}" and is already published.`
          : `An AI draft quiz already exists for "${lecture.title}" — approve or delete it below.`,
      },
    });
  }
  const draftQuestions = generateQuizDraftFromText(lecture.title, lecture.transcript || lecture.title);
  const quiz = await prisma.quiz.create({
    data: {
      moduleId: lecture.moduleId,
      title: `AI Draft Quiz: ${lecture.title}`,
      topic: lecture.module.title,
      isAiGenerated: true,
      approved: false,
      generatedFromLectureId: lecture.id,
      questions: {
        create: draftQuestions.map((q, idx) => ({
          questionText: q.questionText,
          questionType: q.questionType,
          orderIndex: idx,
          options: { create: q.options },
        })),
      },
    },
    include: { questions: { include: { options: true } } },
  });
  return res.status(201).json(quiz);
});

router.post('/ai/modules/:id/flashcards', requireAuth, async (req: AuthRequest, res) => {
  const mod = await prisma.module.findUnique({
    where: { id: req.params.id },
    include: { lectures: true, flashcards: true },
  });
  if (!mod) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Module not found' } });
  }
  if (mod.flashcards.length > 0) {
    return res.json(mod.flashcards);
  }
  const combined = mod.lectures.map((l) => `${l.title}. ${l.transcript || ''}`).join(' ');
  const cards = generateFlashcardsFromText(mod.title, combined);
  const created = await Promise.all(
    cards.map((c) =>
      prisma.flashcard.create({
        data: { moduleId: mod.id, question: c.question, answer: c.answer },
      }),
    ),
  );
  return res.status(201).json(created);
});

router.post('/ai/study-plan', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({ courseId: z.string().uuid() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId },
    include: { modules: { include: { lectures: true }, orderBy: { orderIndex: 'asc' } } },
  });
  if (!course) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Course not found' } });
  }
  const mastery = await prisma.topicMastery.findMany({
    where: { userId: req.user!.sub },
    orderBy: { masteryScore: 'asc' },
  });
  const weakTopics = mastery.filter((m) => m.masteryScore < 75).map((m) => m.topic);

  const plan = {
    courseTitle: course.title,
    focusTopics: weakTopics.length ? weakTopics : course.modules.map((m) => m.title).slice(0, 2),
    days: course.modules.slice(0, 7).map((m, idx) => ({
      day: idx + 1,
      module: m.title,
      tasks: m.lectures.map((l) => `Watch & summarize: ${l.title}`),
      estimatedMinutes: Math.max(25, m.lectures.length * 15),
      priority: weakTopics.includes(m.title) ? 'High (review weak topic)' : 'Normal',
    })),
  };

  const saved = await prisma.studyPlan.create({
    data: {
      userId: req.user!.sub,
      courseId: course.id,
      planJson: plan,
    },
  });
  return res.status(201).json(saved);
});

router.get('/recommendations/me', requireAuth, async (req: AuthRequest, res) => {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: req.user!.sub },
    select: { courseId: true },
  });
  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const courses = await prisma.course.findMany({
    where: { status: 'approved' },
    include: { instructor: { select: { fullName: true } } },
    orderBy: { rating: 'desc' },
    take: 10,
  });
  const recommended = courses
    .filter((c) => !enrolledIds.has(c.id))
    .slice(0, 3)
    .map((c, i) => ({
      id: c.id,
      course: c,
      score: Number((0.94 - i * 0.06).toFixed(2)),
      reason: `High-rated ${c.difficulty} ${c.category} course matching your learning track.`,
    }));
  return res.json(recommended);
});

export default router;
