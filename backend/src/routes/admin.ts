import { Router } from 'express';
import { z } from 'zod';
import { RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole, AuthRequest } from '../lib/auth';

const router = Router();

router.get('/admin/users', requireAuth, requireRole('admin'), async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      _count: { select: { enrollments: true, courses: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(users);
});

router.put('/admin/users/:id/role', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const schema = z.object({ role: z.nativeEnum(RoleName) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { role: parsed.data.role },
    select: { id: true, fullName: true, email: true, role: true, isActive: true },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.sub, action: 'UPDATE_ROLE', entity: 'User', entityId: user.id, metadata: { role: user.role } },
  });
  return res.json(user);
});

router.put('/admin/users/:id/suspend', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const schema = z.object({ isActive: z.boolean().optional() });
  const parsed = schema.safeParse(req.body || {});
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
  }
  const nextActive = parsed.success && parsed.data.isActive !== undefined ? parsed.data.isActive : !target.isActive;
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { isActive: nextActive },
    select: { id: true, fullName: true, email: true, role: true, isActive: true },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.sub, action: nextActive ? 'ACTIVATE_USER' : 'SUSPEND_USER', entity: 'User', entityId: user.id },
  });
  return res.json(user);
});

router.delete('/admin/users/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  if (req.params.id === req.user!.sub) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'You cannot delete your own admin account' } });
  }
  await prisma.user.delete({ where: { id: req.params.id } });
  await prisma.auditLog.create({
    data: { actorId: req.user!.sub, action: 'DELETE_USER', entity: 'User', entityId: req.params.id },
  });
  return res.json({ ok: true });
});

router.get('/admin/courses/pending', requireAuth, requireRole('admin'), async (_req, res) => {
  const courses = await prisma.course.findMany({
    where: { status: 'pending' },
    include: {
      instructor: { select: { id: true, fullName: true, email: true } },
      _count: { select: { modules: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(courses);
});

router.get('/admin/analytics/overview', requireAuth, requireRole('admin'), async (_req, res) => {
  const [totalUsers, totalCourses, approvedCourses, pendingCourses, totalEnrollments, certificatesIssued, flaggedPosts, aiMessages] =
    await Promise.all([
      prisma.user.count(),
      prisma.course.count(),
      prisma.course.count({ where: { status: 'approved' } }),
      prisma.course.count({ where: { status: 'pending' } }),
      prisma.enrollment.count(),
      prisma.certificate.count(),
      prisma.discussionPost.count({ where: { isFlagged: true } }),
      prisma.aiChatMessage.count({ where: { sender: 'ai' } }),
    ]);

  const enrollments = await prisma.enrollment.findMany({ select: { progressPercent: true } });
  const avgCompletion = enrollments.length
    ? Math.round(enrollments.reduce((acc, e) => acc + e.progressPercent, 0) / enrollments.length)
    : 0;

  return res.json({
    totalUsers,
    totalCourses,
    approvedCourses,
    pendingCourses,
    totalEnrollments,
    certificatesIssued,
    avgCompletion,
    flaggedPosts,
    aiMessages,
  });
});

router.get('/admin/moderation/flagged-posts', requireAuth, requireRole('admin'), async (_req, res) => {
  const posts = await prisma.discussionPost.findMany({
    where: { isFlagged: true },
    include: {
      author: { select: { id: true, fullName: true, email: true } },
      thread: { select: { id: true, title: true, courseId: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(posts);
});

router.delete('/admin/posts/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  await prisma.discussionPost.delete({ where: { id: req.params.id } });
  await prisma.auditLog.create({
    data: { actorId: req.user!.sub, action: 'DELETE_POST', entity: 'DiscussionPost', entityId: req.params.id },
  });
  return res.json({ ok: true });
});

router.get('/instructor/analytics', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const where = req.user!.role === 'admin' ? {} : { instructorId: req.user!.sub };
  const courses = await prisma.course.findMany({
    where,
    include: {
      enrollments: { select: { progressPercent: true } },
      modules: {
        include: {
          lectures: { include: { progress: { select: { completed: true } } } },
          quizzes: { include: { attempts: { select: { score: true } } } },
        },
        orderBy: { orderIndex: 'asc' },
      },
    },
  });

  const result = courses.map((c) => {
    const enrollCount = c.enrollments.length;
    const avgProgress = enrollCount
      ? Math.round(c.enrollments.reduce((s, e) => s + e.progressPercent, 0) / enrollCount)
      : 0;
    const quizScores = c.modules
      .flatMap((m) => m.quizzes)
      .flatMap((q) => q.attempts)
      .map((a) => a.score)
      .filter((s): s is number => typeof s === 'number');
    const avgQuizScore = quizScores.length
      ? Math.round(quizScores.reduce((s, v) => s + v, 0) / quizScores.length)
      : 0;

    const lectureCompletion = c.modules.flatMap((m) =>
      m.lectures.map((l) => {
        const completedCount = l.progress.filter((p) => p.completed).length;
        return {
          lectureId: l.id,
          title: l.title,
          moduleTitle: m.title,
          completedCount,
          completionRate: enrollCount ? Math.round((completedCount / enrollCount) * 100) : 0,
        };
      }),
    );

    return {
      courseId: c.id,
      title: c.title,
      status: c.status,
      enrollmentCount: enrollCount,
      avgProgress,
      avgQuizScore,
      lectureCompletion,
    };
  });

  return res.json(result);
});

export default router;
