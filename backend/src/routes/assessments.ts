import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, requireRole } from '../lib/auth';
import { recalculateCourseProgress } from '../lib/progress';

export const assessmentsRouter = Router();
const MAX_QUIZ_ATTEMPTS = 3;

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
  const assignment = await prisma.assignment.findUnique({ where: { id: req.params.id } });
  if (!assignment) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Assignment not found' } });
  }
  const enrolled = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: req.user!.sub, courseId: assignment.courseId } },
  });
  if (!enrolled) {
    return res.status(403).json({
      error: { code: 'ENROLLMENT_REQUIRED', message: 'Please enroll in this course before submitting this assignment.' },
    });
  }
  const fileUrl = String(req.body?.fileUrl || req.body?.notes || '').trim();
  if (!fileUrl) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Submission URL or notes are required.' } });
  }
  const submission = await prisma.assignmentSubmission.create({
    data: { assignmentId: assignment.id, userId: req.user!.sub, fileUrl, notes: req.body?.notes || null },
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

assessmentsRouter.delete('/quizzes/:id', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  await prisma.quiz.delete({ where: { id: req.params.id } });
  return res.json({ ok: true });
});

assessmentsRouter.put('/submissions/:id/grade', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const grade = Number(req.body?.grade);
  const sub = await prisma.assignmentSubmission.update({
    where: { id: req.params.id },
    data: { grade: Number.isFinite(grade) ? grade : null, feedback: req.body?.feedback || null },
  });
  return res.json(sub);
});

assessmentsRouter.get('/quizzes/:id', requireAuth, async (req: AuthRequest, res) => {
  const quiz = await prisma.quiz.findUnique({
    where: { id: req.params.id },
    include: {
      module: { include: { course: { select: { id: true, title: true } } } },
      questions: {
        orderBy: { orderIndex: 'asc' },
        include: { options: { select: { id: true, optionText: true, isCorrect: true } } },
      },
    },
  });
  if (!quiz) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Quiz not found' } });

  const submittedAttempts = await prisma.quizAttempt.findMany({
    where: { quizId: quiz.id, userId: req.user!.sub, submittedAt: { not: null } },
    include: { answers: true },
    orderBy: { submittedAt: 'desc' },
  });
  const attemptsUsed = submittedAttempts.length;
  const attemptsRemaining = Math.max(0, MAX_QUIZ_ATTEMPTS - attemptsUsed);
  const existing = submittedAttempts[0] || null;

  let userAttempt: {
    id: string;
    score: number;
    submittedAt: Date | null;
    correctCount: number;
    wrongCount: number;
    total: number;
    results: {
      questionId: string;
      isCorrect: boolean;
      selectedOptionIds: string[];
      selectedOptionTexts: string[];
      correctOptionTexts: string[];
      textAnswer: string | null;
    }[];
  } | null = null;

  if (existing) {
    const total = quiz.questions.length;
    const answerMap = new Map(existing.answers.map((a) => [a.questionId, a]));
    const correctCount = quiz.questions.filter((q) => answerMap.get(q.id)?.isCorrect).length;
    const wrongCount = Math.max(0, total - correctCount);
    userAttempt = {
      id: existing.id,
      score: Math.round(existing.score || 0),
      submittedAt: existing.submittedAt,
      correctCount,
      wrongCount,
      total,
      results: quiz.questions.map((q) => {
        const a = answerMap.get(q.id);
        const correctOptionTexts = q.options.filter((o) => o.isCorrect).map((o) => o.optionText);
        const selectedIds = a?.selectedOptionIds || [];
        const selectedOptionTexts = q.options
          .filter((o) => selectedIds.includes(o.id))
          .map((o) => o.optionText);
        return {
          questionId: q.id,
          isCorrect: Boolean(a?.isCorrect),
          selectedOptionIds: selectedIds,
          selectedOptionTexts,
          correctOptionTexts,
          textAnswer: a?.textAnswer || null,
        };
      }),
    };
  }

  // Never leak isCorrect in the question options payload
  const sanitizedQuestions = quiz.questions.map((q) => ({
    ...q,
    options: q.options.map(({ id, optionText }) => ({ id, optionText })),
  }));

  const enrollment =
    req.user!.role === 'student'
      ? await prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: req.user!.sub, courseId: quiz.module.courseId } },
        })
      : { id: 'staff' };

  return res.json({
    ...quiz,
    questions: sanitizedQuestions,
    userAttempt,
    attemptsUsed,
    maxAttempts: MAX_QUIZ_ATTEMPTS,
    attemptsRemaining,
    canReattempt: attemptsRemaining > 0 && Boolean(enrollment),
    enrolled: Boolean(enrollment),
  });
});

assessmentsRouter.post('/quizzes', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const { moduleId, title, topic, questions } = req.body || {};
  if (!moduleId || !title) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'moduleId and title required' } });
  const duplicate = await prisma.quiz.findFirst({
    where: { moduleId, title: { equals: String(title).trim(), mode: 'insensitive' } },
  });
  if (duplicate) {
    return res.status(409).json({
      error: { code: 'QUIZ_ALREADY_EXISTS', message: `Quiz "${title}" already exists in this module.` },
    });
  }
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
  const quiz = await prisma.quiz.findUnique({
    where: { id: req.params.id },
    include: { module: { select: { courseId: true } } },
  });
  if (!quiz) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Quiz not found' } });
  }
  if (req.user!.role === 'student') {
    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: req.user!.sub, courseId: quiz.module.courseId } },
    });
    if (!enrolled) {
      return res.status(403).json({
        error: { code: 'ENROLLMENT_REQUIRED', message: 'Please enroll in this course before attempting its quiz.' },
      });
    }
  }
  const attemptsUsed = await prisma.quizAttempt.count({
    where: { quizId: req.params.id, userId: req.user!.sub, submittedAt: { not: null } },
  });
  if (attemptsUsed >= MAX_QUIZ_ATTEMPTS) {
    return res.status(409).json({
      error: {
        code: 'QUIZ_MAX_ATTEMPTS_REACHED',
        message: `Maximum attempts reached (${MAX_QUIZ_ATTEMPTS}/${MAX_QUIZ_ATTEMPTS}). You cannot attempt this quiz again.`,
      },
    });
  }
  const inProgress = await prisma.quizAttempt.findFirst({
    where: { quizId: req.params.id, userId: req.user!.sub, submittedAt: null },
    orderBy: { startedAt: 'desc' },
  });
  if (inProgress) return res.json(inProgress);

  const attempt = await prisma.quizAttempt.create({
    data: { quizId: req.params.id, userId: req.user!.sub },
  });
  return res.status(201).json(attempt);
});

assessmentsRouter.post('/attempts/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  const attempt = await prisma.quizAttempt.findUnique({
    where: { id: req.params.id },
    include: { quiz: { include: { module: true, questions: { include: { options: true } } } } },
  });
  if (!attempt || attempt.userId !== req.user!.sub) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Attempt not found' } });
  }
  if (attempt.submittedAt) {
    return res.status(409).json({
      error: { code: 'QUIZ_ALREADY_COMPLETED', message: 'This quiz attempt has already been submitted.' },
    });
  }
  const answers: { questionId: string; selectedOptionIds?: string[]; textAnswer?: string }[] = req.body?.answers || [];
  let correctCount = 0;
  const total = attempt.quiz.questions.length;
  const results: {
    questionId: string;
    isCorrect: boolean;
    selectedOptionIds: string[];
    selectedOptionTexts: string[];
    correctOptionTexts: string[];
    textAnswer: string | null;
  }[] = [];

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
    results.push({
      questionId: q.id,
      isCorrect,
      selectedOptionIds: selected,
      selectedOptionTexts: q.options.filter((o) => selected.includes(o.id)).map((o) => o.optionText),
      correctOptionTexts: q.options.filter((o) => o.isCorrect).map((o) => o.optionText),
      textAnswer: a?.textAnswer || null,
    });
  }

  const wrongCount = Math.max(0, total - correctCount);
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
  const progress = await recalculateCourseProgress(req.user!.sub, attempt.quiz.module.courseId);
  const attemptsUsed = await prisma.quizAttempt.count({
    where: { quizId: attempt.quizId, userId: req.user!.sub, submittedAt: { not: null } },
  });
  const attemptsRemaining = Math.max(0, MAX_QUIZ_ATTEMPTS - attemptsUsed);
  return res.json({
    attempt: updated,
    score,
    correctCount,
    wrongCount,
    total,
    results,
    progress,
    attemptsUsed,
    maxAttempts: MAX_QUIZ_ATTEMPTS,
    attemptsRemaining,
    canReattempt: attemptsRemaining > 0,
  });
});
