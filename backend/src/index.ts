import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { prisma } from './lib/prisma';
import { authRouter } from './routes/auth';
import { coursesRouter } from './routes/courses';
import { learningRouter } from './routes/learning';
import { assessmentsRouter } from './routes/assessments';
import aiRoutes from './routes/ai';
import communityRoutes from './routes/community';
import adminRoutes from './routes/admin';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
        return cb(null, true);
      }
      return cb(null, true);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });
const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({ status: 'ok', service: 'vertex-learn-ai-backend', db: 'connected' });
  } catch {
    return res.status(503).json({ status: 'degraded', service: 'vertex-learn-ai-backend', db: 'unreachable' });
  }
});

app.get('/api/docs', (_req, res) => {
  return res.json({
    title: 'Vertex Learn AI (LMS-AI) API',
    version: '1.0.0',
    baseUrl: '/api/v1',
    endpoints: [
      'POST /api/v1/auth/register',
      'POST /api/v1/auth/login',
      'POST /api/v1/auth/refresh',
      'POST /api/v1/auth/logout',
      'GET  /api/v1/auth/me',
      'GET  /api/v1/courses',
      'GET  /api/v1/courses/:id',
      'POST /api/v1/courses',
      'POST /api/v1/courses/:id/modules',
      'POST /api/v1/modules/:moduleId/lectures',
      'POST /api/v1/courses/:id/approve',
      'POST /api/v1/courses/:id/enroll',
      'GET  /api/v1/enrollments/me',
      'POST /api/v1/lectures/:id/progress',
      'GET/POST /api/v1/lectures/:id/notes',
      'GET/POST /api/v1/lectures/:id/bookmarks',
      'GET  /api/v1/certificates/:courseId/view',
      'POST /api/v1/assignments',
      'POST /api/v1/assignments/:id/submit',
      'PUT  /api/v1/submissions/:id/grade',
      'GET  /api/v1/quizzes/:id',
      'POST /api/v1/quizzes',
      'POST /api/v1/quizzes/:id/attempt',
      'POST /api/v1/attempts/:id/submit',
      'POST /api/v1/ai/chat/sessions',
      'POST /api/v1/ai/chat/sessions/:id/messages',
      'PUT  /api/v1/ai/chat/sessions/:id/mode',
      'POST /api/v1/ai/lectures/:id/summarize',
      'POST /api/v1/ai/lectures/:id/generate-quiz',
      'POST /api/v1/ai/modules/:id/flashcards',
      'POST /api/v1/ai/study-plan',
      'GET  /api/v1/recommendations/me',
      'GET/POST /api/v1/courses/:id/threads',
      'POST /api/v1/threads/:id/posts',
      'POST /api/v1/posts/:id/flag',
      'POST /api/v1/courses/:id/announcements',
      'GET  /api/v1/notifications/me',
      'GET  /api/v1/users/me/badges',
      'GET  /api/v1/users/me/streak',
      'GET  /api/v1/leaderboard/:courseId',
      'GET  /api/v1/admin/users',
      'PUT  /api/v1/admin/users/:id/role',
      'PUT  /api/v1/admin/users/:id/suspend',
      'GET  /api/v1/admin/courses/pending',
      'GET  /api/v1/admin/analytics/overview',
      'GET  /api/v1/admin/moderation/flagged-posts',
      'DELETE /api/v1/admin/posts/:id',
      'GET  /api/v1/instructor/analytics',
    ],
  });
});

app.use('/api/v1/auth', authLimiter, authRouter);
app.use('/api/v1/ai', aiLimiter);
app.use('/api/v1/courses', coursesRouter);
app.use('/api/v1', learningRouter);
app.use('/api/v1', assessmentsRouter);
app.use('/api/v1', aiRoutes);
app.use('/api/v1', communityRoutes);
app.use('/api/v1', adminRoutes);

app.use((_req, res) => {
  return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  return res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Unexpected server error' } });
});

app.listen(PORT, () => {
  console.log(`Vertex Learn AI backend listening on http://localhost:${PORT}`);
});
