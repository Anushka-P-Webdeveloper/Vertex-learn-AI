import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, requireRole } from '../lib/auth';
import { recalculateCourseProgress } from '../lib/progress';

export const learningRouter = Router();

async function touchStreak(userId: string) {
  const now = new Date();
  const existing = await prisma.streak.findUnique({ where: { userId } });
  if (!existing) {
    await prisma.streak.create({ data: { userId, currentStreak: 1, longestStreak: 1, lastActiveAt: now } });
    return;
  }
  const diffDays = Math.floor((now.getTime() - existing.lastActiveAt.getTime()) / 86_400_000);
  if (diffDays <= 0) return;
  const next = diffDays === 1 ? existing.currentStreak + 1 : 1;
  await prisma.streak.update({
    where: { userId },
    data: { currentStreak: next, longestStreak: Math.max(existing.longestStreak, next), lastActiveAt: now },
  });
  if (next >= 7) {
    const streakBadge = await prisma.badge.findUnique({ where: { name: '7-Day Streak' } });
    if (streakBadge) {
      await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId, badgeId: streakBadge.id } },
        update: {},
        create: { userId, badgeId: streakBadge.id },
      });
    }
  }
}

learningRouter.post('/courses/:id/enroll', requireAuth, requireRole('student'), async (req: AuthRequest, res) => {
  const course = await prisma.course.findFirst({ where: { id: req.params.id, status: 'approved' } });
  if (!course) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Course not found or not approved' } });
  const existing = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: req.user!.sub, courseId: course.id } },
  });
  if (existing) {
    return res.status(200).json({ ...existing, alreadyEnrolled: true });
  }
  const enrollment = await prisma.enrollment.create({
    data: { userId: req.user!.sub, courseId: course.id },
  });
  await prisma.notification.create({
    data: { userId: req.user!.sub, title: 'Enrolled successfully', body: `You are now enrolled in "${course.title}".` },
  });
  return res.status(201).json(enrollment);
});

learningRouter.get('/enrollments/me', requireAuth, async (req: AuthRequest, res) => {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: req.user!.sub },
    include: {
      course: {
        include: {
          instructor: { select: { fullName: true } },
          modules: { include: { _count: { select: { lectures: true } } } },
        },
      },
      lectureProgress: true,
    },
    orderBy: { enrolledAt: 'desc' },
  });
  return res.json(enrollments);
});

learningRouter.post('/lectures/:id/progress', requireAuth, async (req: AuthRequest, res) => {
  const lecture = await prisma.lecture.findUnique({ where: { id: req.params.id }, include: { module: true } });
  if (!lecture) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Lecture not found' } });
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: req.user!.sub, courseId: lecture.module.courseId } },
  });
  if (!enrollment) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Enroll in this course first' } });

  const incomingWatched = Math.max(0, Number(req.body?.watchedSeconds || 0));
  const incomingDuration = Math.max(0, Math.floor(Number(req.body?.durationSeconds || 0)));
  const wantComplete = Boolean(req.body?.completed);

  // Sync lecture.durationSeconds to the player's true media duration when reported
  let effectiveDuration = lecture.durationSeconds;
  if (incomingDuration > 0 && Math.abs(incomingDuration - lecture.durationSeconds) > 5) {
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { durationSeconds: incomingDuration },
    });
    effectiveDuration = incomingDuration;
  }

  const existingProg = await prisma.lectureProgress.findUnique({
    where: { enrollmentId_lectureId: { enrollmentId: enrollment.id, lectureId: lecture.id } },
  });
  const watchedSeconds = Math.max(existingProg?.watchedSeconds || 0, incomingWatched);

  const requiredSeconds = effectiveDuration > 0 ? Math.floor(effectiveDuration * 0.95) : 0;
  if (wantComplete && !existingProg?.completed && requiredSeconds > 0 && watchedSeconds < requiredSeconds) {
    const pctWatched = Math.min(99, Math.round((watchedSeconds / effectiveDuration) * 100));
    return res.status(400).json({
      error: {
        code: 'VIDEO_NOT_COMPLETED',
        message: `Watch the full video before marking complete (currently ${pctWatched}% watched).`,
      },
    });
  }

  const completed = Boolean(existingProg?.completed || wantComplete);

  const prog = await prisma.lectureProgress.upsert({
    where: { enrollmentId_lectureId: { enrollmentId: enrollment.id, lectureId: lecture.id } },
    update: { watchedSeconds, ...(completed ? { completed: true } : {}), lastWatchedAt: new Date() },
    create: { enrollmentId: enrollment.id, lectureId: lecture.id, watchedSeconds, completed },
  });

  const breakdown = await recalculateCourseProgress(req.user!.sub, lecture.module.courseId);
  await touchStreak(req.user!.sub);
  return res.json({
    progress: prog,
    ...(breakdown || { progressPercent: 0, certificateIssued: false }),
  });
});

learningRouter.get('/lectures/:id/notes', requireAuth, async (req: AuthRequest, res) => {
  const notes = await prisma.note.findMany({
    where: { userId: req.user!.sub, lectureId: req.params.id },
    orderBy: { timestampSeconds: 'asc' },
  });
  return res.json(notes);
});

learningRouter.post('/lectures/:id/notes', requireAuth, async (req: AuthRequest, res) => {
  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Note content required' } });
  const note = await prisma.note.create({
    data: {
      userId: req.user!.sub,
      lectureId: req.params.id,
      timestampSeconds: Math.max(0, Number(req.body?.timestampSeconds || 0)),
      content,
    },
  });
  return res.status(201).json(note);
});

learningRouter.get('/lectures/:id/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  const items = await prisma.bookmark.findMany({
    where: { userId: req.user!.sub, lectureId: req.params.id },
    orderBy: { timestampSeconds: 'asc' },
  });
  return res.json(items);
});

learningRouter.post('/lectures/:id/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  const label = String(req.body?.label || '').trim();
  if (!label) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Bookmark label required' } });
  const item = await prisma.bookmark.create({
    data: {
      userId: req.user!.sub,
      lectureId: req.params.id,
      timestampSeconds: Math.max(0, Number(req.body?.timestampSeconds || 0)),
      label,
    },
  });
  return res.status(201).json(item);
});

learningRouter.get('/certificates/:courseId/view', requireAuth, async (req: AuthRequest, res) => {
  const cert = await prisma.certificate.findUnique({
    where: { userId_courseId: { userId: req.user!.sub, courseId: req.params.courseId } },
    include: { user: true, course: { include: { instructor: true } } },
  });
  if (!cert) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Complete 100% of the course to unlock certificate' } });
  return res.json({
    id: cert.id,
    studentName: cert.user.fullName,
    courseTitle: cert.course.title,
    instructorName: cert.course.instructor.fullName,
    issuedAt: cert.issuedAt,
  });
});
