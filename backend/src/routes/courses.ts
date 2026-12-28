import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, requireRole } from '../lib/auth';
import { cacheDel, cacheGet, cacheSet } from '../lib/redis';
import { chunkTranscript } from '../lib/rag';

export const coursesRouter = Router();

const courseSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  category: z.string().min(2),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  thumbnailUrl: z.string().optional(),
  price: z.number().min(0).default(0),
});

coursesRouter.get('/', async (req, res) => {
  const category = String(req.query.category || '').trim();
  const difficulty = String(req.query.difficulty || '').trim();
  const minRating = Number(req.query.rating || 0);
  const q = String(req.query.q || '').trim();
  const includeAll = req.query.all === 'true';

  const cacheKey = `courses:${category}:${difficulty}:${minRating}:${q}:${includeAll}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const courses = await prisma.course.findMany({
    where: {
      ...(includeAll ? {} : { status: 'approved' }),
      ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
      ...(difficulty ? { difficulty: difficulty as 'beginner' | 'intermediate' | 'advanced' } : {}),
      ...(minRating > 0 ? { rating: { gte: minRating } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { category: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      instructor: { select: { id: true, fullName: true } },
      _count: { select: { enrollments: true, modules: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  await cacheSet(cacheKey, courses, 120);
  return res.json(courses);
});

coursesRouter.get('/mine', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const courses = await prisma.course.findMany({
    where: req.user!.role === 'admin' ? {} : { instructorId: req.user!.sub },
    include: {
      modules: {
        orderBy: { orderIndex: 'asc' },
        include: { lectures: { orderBy: { orderIndex: 'asc' } }, quizzes: true },
      },
      assignments: {
        orderBy: { dueDate: 'asc' },
        include: { _count: { select: { submissions: true } } },
      },
      _count: { select: { enrollments: true, assignments: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(courses);
});

coursesRouter.get('/:id', async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { id: req.params.id },
    include: {
      instructor: { select: { id: true, fullName: true, email: true } },
      modules: {
        orderBy: { orderIndex: 'asc' },
        include: {
          lectures: { orderBy: { orderIndex: 'asc' } },
          quizzes: { include: { _count: { select: { questions: true } } } },
          flashcards: true,
        },
      },
      assignments: { orderBy: { dueDate: 'asc' } },
      announcements: { orderBy: { createdAt: 'desc' }, include: { author: { select: { fullName: true } } } },
      _count: { select: { enrollments: true } },
    },
  });
  if (!course) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Course not found' } });
  return res.json(course);
});

coursesRouter.post('/', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const parsed = courseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });

  const course = await prisma.course.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      difficulty: parsed.data.difficulty,
      thumbnailUrl: parsed.data.thumbnailUrl || null,
      price: parsed.data.price,
      instructorId: req.user!.sub,
      status: req.user!.role === 'admin' ? 'approved' : 'pending',
    },
  });
  await cacheDel('courses::::false');
  return res.status(201).json(course);
});

coursesRouter.put('/:id', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const existing = await prisma.course.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Course not found' } });
  if (req.user!.role !== 'admin' && existing.instructorId !== req.user!.sub) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not your course' } });
  }
  const updated = await prisma.course.update({
    where: { id: existing.id },
    data: {
      ...(req.body?.title ? { title: String(req.body.title).trim() } : {}),
      ...(req.body?.description ? { description: String(req.body.description).trim() } : {}),
      ...(req.body?.category ? { category: String(req.body.category).trim() } : {}),
      ...(req.body?.difficulty ? { difficulty: req.body.difficulty } : {}),
      ...(req.body?.thumbnailUrl !== undefined ? { thumbnailUrl: String(req.body.thumbnailUrl || '').trim() || null } : {}),
      ...(req.body?.price !== undefined ? { price: Math.max(0, Number(req.body.price) || 0) } : {}),
    },
  });
  await cacheDel('courses::::false');
  return res.json(updated);
});

coursesRouter.post('/:id/modules', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const title = String(req.body?.title || '').trim();
  if (!title) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Module title is required' } });
  const course = await prisma.course.findUnique({ where: { id: req.params.id } });
  if (!course) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Course not found' } });
  if (req.user!.role !== 'admin' && course.instructorId !== req.user!.sub) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not your course' } });
  }
  const count = await prisma.module.count({ where: { courseId: course.id } });
  const mod = await prisma.module.create({ data: { courseId: course.id, title, orderIndex: count } });
  return res.status(201).json(mod);
});

coursesRouter.post('/modules/:moduleId/lectures', requireAuth, requireRole('instructor', 'admin'), async (req: AuthRequest, res) => {
  const mod = await prisma.module.findUnique({ where: { id: req.params.moduleId }, include: { course: true } });
  if (!mod) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Module not found' } });
  if (req.user!.role !== 'admin' && mod.course.instructorId !== req.user!.sub) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not your course' } });
  }
  const title = String(req.body?.title || '').trim();
  if (!title) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Lecture title is required' } });
  const transcript = String(req.body?.transcript || '').trim() || null;
  const count = await prisma.lecture.count({ where: { moduleId: mod.id } });
  const lecture = await prisma.lecture.create({
    data: {
      moduleId: mod.id,
      title,
      videoUrl: req.body?.videoUrl || null,
      transcript,
      durationSeconds: Number(req.body?.durationSeconds || 300),
      orderIndex: count,
      resourceUrls: Array.isArray(req.body?.resourceUrls)
        ? req.body.resourceUrls.map((u: unknown) => String(u).trim()).filter(Boolean)
        : [],
    },
  });
  if (transcript) {
    const chunks = chunkTranscript(transcript);
    if (chunks.length) {
      await prisma.documentChunk.createMany({
        data: chunks.map((c) => ({
          courseId: mod.courseId,
          lectureId: lecture.id,
          chunkText: c.chunkText,
          timestampSeconds: c.timestampSeconds,
        })),
      });
    }
  }
  return res.status(201).json(lecture);
});

coursesRouter.post('/:id/approve', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
  const comment = req.body?.comment ? String(req.body.comment) : null;
  const course = await prisma.course.update({
    where: { id: req.params.id },
    data: { status: decision },
  });
  await prisma.courseApproval.create({
    data: { courseId: course.id, reviewedBy: req.user!.sub, decision, comment },
  });
  await prisma.notification.create({
    data: {
      userId: course.instructorId,
      title: `Course ${decision}`,
      body: `"${course.title}" was ${decision} by an admin.${comment ? ` Note: ${comment}` : ''}`,
    },
  });
  await cacheDel('courses::::false');
  return res.json(course);
});
