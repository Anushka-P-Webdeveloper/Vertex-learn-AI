import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, requireRole } from '../lib/auth';

export const assessmentsRouter = Router();

assessmentsRouter.post('/assignments', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const { courseId, title, instructions, dueDate } = req.body || {};
  if (!courseId || !title || !instructions) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'courseId, title, and instructions are required' } });
  }
  const assignment = await prisma.assignment.create({
    data: { courseId, title, instructions, dueDate: dueDate ? new Date(dueDate) : null },
  });
  return res.status(201).json(assignment);
});

assessmentsRouter.post('/assignments/:id/submit', requireAuth, requireRole('student'), async (req: AuthRequest, res) => {
  const fileUrl = String(req.body?.fileUrl || req.body?.notes || 'submitted-work.pdf').trim();
  const submission = await prisma.assignmentSubmission.create({
    data: { assignmentId: req.params.id, userId: req.user!.sub, fileUrl, notes: req.body?.notes || null },
  });
  return res.status(201).json(submission);
});

assessmentsRouter.get('/assignments/:id/submissions', requireAuth, requireRole('instructor', 'admin'), async (_req: AuthRequest, res) => {
  const items = await prisma.assignmentSubmission.findMany({
    where: { assignmentId: _req.params.id },
    include: { user: { select: { id: true, fullName: true, email: true } } },
    orderBy: { submittedAt: 'desc' },
  });
  return res.json(items);
});

assessmentsRouter.patch('/quizzes/:id/approve', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const quiz = await prisma.quiz.update({
    where: { id: req.params.id },
    data: { approved: req.body?.approved !== undefined ? Boolean(req.body.approved) : true },
  });
  return res.json(quiz);
});

assessmentsRouter.put('/submissions/:id/grade', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const grade = Number(req.body?.grade);
  const sub = await prisma.assignmentSubmission.update({
    where: { id: req.params.id },
    data: { grade: Number.isFinite(grade) ? grade : null, feedback: req.body?.feedback || null },
  });
  return res.json(sub);
});

assessmentsRouter.get('/quizzes/:id', requireAuth, async (req, res) => {
  const quiz = await prisma.quiz.findUnique({
    where: { id: req.params.id },
    include: {
      module: { include: { course: { select: { id: true, title: true } } } },
      questions: {
        orderBy: { orderIndex: 'asc' },
        include: { options: { select: { id: true, optionText: true } } },
      },
    },
  });
  if (!quiz) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Quiz not found' } });
  return res.json(quiz);
});

assessmentsRouter.post('/quizzes', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const { moduleId, title, topic, questions } = req.body || {};
  if (!moduleId || !title) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'moduleId and title required' } });
  const quiz = await prisma.quiz.create({
    data: {
      moduleId,
      title,
      topic: topic || 'General',
      approved: true,
      questions: {
        create: (questions || []).map((q: any, i: number) => ({
          questionText: q.questionText,
          questionType: q.questionType || 'mcq',
          orderIndex: i,
          options: { create: (q.options || []).map((o: any) => ({ optionText: o.optionText, isCorrect: Boolean(o.isCorrect) })) },
        })),
      },
    },
    include: { questions: { include: { options: true } } },
  });
  return res.status(201).json(quiz);
});

assessmentsRouter.post('/quizzes/:id/attempt', requireAuth, async (req: AuthRequest, res) => {
  const attempt = await prisma.quizAttempt.create({
    data: { quizId: req.params.id, userId: req.user!.sub },
  });
  return res.status(201).json(attempt);
});

assessmentsRouter.post('/attempts/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  const attempt = await prisma.quizAttempt.findUnique({
    where: { id: req.params.id },
    include: { quiz: { include: { questions: { include: { options: true } } } } },
  });
  if (!attempt || attempt.userId !== req.user!.sub) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Attempt not found' } });
  }
  const answers: { questionId: string; selectedOptionIds?: string[]; textAnswer?: string }[] = req.body?.answers || [];
  let correctCount = 0;
  const total = attempt.quiz.questions.length;

  for (const q of attempt.quiz.questions) {
    const a = answers.find((x) => x.questionId === q.id);
    const selected = a?.selectedOptionIds || [];
    let isCorrect = false;
    if (q.questionType === 'mcq' || q.questionType === 'multi_select') {
      const expected = q.options.filter((o) => o.isCorrect).map((o) => o.id).sort();
      const actual = [...selected].sort();
      isCorrect = expected.length === actual.length && expected.every((id, idx) => id === actual[idx]);
    } else if (q.questionType === 'short_answer') {
      isCorrect = Boolean(a?.textAnswer && a.textAnswer.trim().length >= 3);
    }
    if (isCorrect) correctCount++;
    await prisma.quizAnswer.create({
      data: {
        attemptId: attempt.id,
        questionId: q.id,
        selectedOptionIds: selected,
        textAnswer: a?.textAnswer || null,
        isCorrect,
      },
    });
  }

  const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const updated = await prisma.quizAttempt.update({
    where: { id: attempt.id },
    data: { score, submittedAt: new Date() },
  });

  await prisma.topicMastery.upsert({
    where: { userId_topic: { userId: req.user!.sub, topic: attempt.quiz.topic } },
    update: { masteryScore: score },
    create: { userId: req.user!.sub, topic: attempt.quiz.topic, masteryScore: score },
  });

  if (score >= 90) {
    const badge = await prisma.badge.findUnique({ where: { name: 'Quiz Master' } });
    if (badge) {
      await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId: req.user!.sub, badgeId: badge.id } },
        update: {},
        create: { userId: req.user!.sub, badgeId: badge.id },
      });
    }
  }
  return res.json({ attempt: updated, score, correctCount, total });
});
