import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole, AuthRequest } from '../lib/auth';

const router = Router();

router.get('/courses/:id/threads', requireAuth, async (req: AuthRequest, res) => {
  const threads = await prisma.discussionThread.findMany({
    where: { courseId: req.params.id },
    include: {
      author: { select: { id: true, fullName: true, role: true } },
      posts: {
        include: { author: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(threads);
});

router.post('/courses/:id/threads', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    title: z.string().min(3).max(160),
    content: z.string().min(1).max(2000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const thread = await prisma.discussionThread.create({
    data: {
      courseId: req.params.id,
      createdBy: req.user!.sub,
      title: parsed.data.title,
      ...(parsed.data.content
        ? { posts: { create: { userId: req.user!.sub, content: parsed.data.content } } }
        : {}),
    },
    include: {
      author: { select: { id: true, fullName: true, role: true } },
      posts: { include: { author: { select: { id: true, fullName: true, role: true } } } },
    },
  });
  return res.status(201).json(thread);
});

router.post('/threads/:id/posts', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({ content: z.string().min(1).max(2000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const thread = await prisma.discussionThread.findUnique({ where: { id: req.params.id } });
  if (!thread) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Thread not found' } });
  }
  const post = await prisma.discussionPost.create({
    data: {
      threadId: thread.id,
      userId: req.user!.sub,
      content: parsed.data.content,
    },
    include: { author: { select: { id: true, fullName: true, role: true } } },
  });
  return res.status(201).json(post);
});

router.post('/posts/:id/flag', requireAuth, async (req: AuthRequest, res) => {
  const post = await prisma.discussionPost.update({
    where: { id: req.params.id },
    data: { isFlagged: true },
  });
  return res.json(post);
});

router.post('/courses/:id/announcements', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const schema = z.object({ content: z.string().min(3).max(2000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.message } });
  }
  const announcement = await prisma.announcement.create({
    data: {
      courseId: req.params.id,
      postedBy: req.user!.sub,
      content: parsed.data.content,
    },
    include: { author: { select: { id: true, fullName: true } } },
  });

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: req.params.id },
    select: { userId: true },
  });
  if (enrollments.length) {
    await prisma.notification.createMany({
      data: enrollments.map((e) => ({
        userId: e.userId,
        title: 'New Course Announcement',
        body: parsed.data.content.slice(0, 120),
      })),
    });
  }
  return res.status(201).json(announcement);
});

router.get('/notifications/me', requireAuth, async (req: AuthRequest, res) => {
  const items = await prisma.notification.findMany({
    where: { userId: req.user!.sub },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  return res.json(items);
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const existing = await prisma.notification.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.userId !== req.user!.sub) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notification not found' } });
  }
  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true },
  });
  return res.json(updated);
});

router.get('/users/me/badges', requireAuth, async (req: AuthRequest, res) => {
  const badges = await prisma.userBadge.findMany({
    where: { userId: req.user!.sub },
    include: { badge: true },
    orderBy: { earnedAt: 'desc' },
  });
  return res.json(badges.map((ub) => ({ ...ub.badge, earnedAt: ub.earnedAt })));
});

router.get('/users/me/streak', requireAuth, async (req: AuthRequest, res) => {
  const streak = await prisma.streak.findUnique({ where: { userId: req.user!.sub } });
  return res.json(streak || { userId: req.user!.sub, currentStreak: 0, longestStreak: 0, lastActiveAt: null });
});

router.get('/leaderboard/:courseId', requireAuth, async (req: AuthRequest, res) => {
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: req.params.courseId },
    include: {
      user: { select: { id: true, fullName: true } },
    },
    orderBy: { progressPercent: 'desc' },
    take: 20,
  });
  return res.json(
    enrollments.map((e, idx) => ({
      rank: idx + 1,
      userId: e.user.id,
      fullName: e.user.fullName,
      progressPercent: Math.round(e.progressPercent),
    })),
  );
});

export default router;
