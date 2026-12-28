import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, requireRole } from '../lib/auth';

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

  const watchedSeconds = Math.max(0, Number(req.body?.watchedSeconds || 0));
  const completed = Boolean(req.body?.completed);

  const prog = await prisma.lectureProgress.upsert({
    where: { enrollmentId_lectureId: { enrollmentId: enrollment.id, lectureId: lecture.id } },
    update: { watchedSeconds, ...(completed ? { completed: true } : {}), lastWatchedAt: new Date() },
    create: { enrollmentId: enrollment.id, lectureId: lecture.id, watchedSeconds, completed },
  });

  const totalLectures = await prisma.lecture.count({ where: { module: { courseId: lecture.module.courseId } } });
  const completedLectures = await prisma.lectureProgress.count({ where: { enrollmentId: enrollment.id, completed: true } });
  const pct = totalLectures > 0 ? Math.round((completedLectures / totalLectures) * 100) : 0;
  await prisma.enrollment.update({ where: { id: enrollment.id }, data: { progressPercent: pct } });

  if (pct === 100) {
    await prisma.certificate.upsert({
      where: { userId_courseId: { userId: req.user!.sub, courseId: lecture.module.courseId } },
      update: {},
      create: {
        userId: req.user!.sub,
        courseId: lecture.module.courseId,
        certificateUrl: `/api/v1/certificates/${lecture.module.courseId}/view`,
      },
    });
    const badge = await prisma.badge.findUnique({ where: { name: 'Course Finisher' } });
    if (badge) {
      await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId: req.user!.sub, badgeId: badge.id } },
        update: {},
        create: { userId: req.user!.sub, badgeId: badge.id },
      });
    }
  }
  await touchStreak(req.user!.sub);
  return res.json({ progress: prog, progressPercent: pct, certificateIssued: pct === 100 });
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
