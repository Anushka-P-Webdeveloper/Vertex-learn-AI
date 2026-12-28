import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/auth';
import { cacheDel, cacheGet, cacheSet } from '../lib/redis';

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['student', 'instructor']).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });
  }
  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: { code: 'CONFLICT', message: 'Email already registered' } });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const user = await prisma.user.create({
    data: {
      fullName: parsed.data.fullName,
      email,
      passwordHash,
      role: parsed.data.role || 'student',
      streak: { create: { currentStreak: 1, longestStreak: 1 } },
    },
  });

  const payload = { sub: user.id, email: user.email, role: user.role, fullName: user.fullName };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  await cacheSet(`rt:${user.id}`, refreshToken, 7 * 86400);

  return res.status(201).json({
    access_token: accessToken,
    refresh_token: refreshToken,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
  });
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email and password' } });
  }
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } });
  }

  const payload = { sub: user.id, email: user.email, role: user.role, fullName: user.fullName };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  await cacheSet(`rt:${user.id}`, refreshToken, 7 * 86400);

  return res.json({
    access_token: accessToken,
    refresh_token: refreshToken,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
  });
});

authRouter.post('/refresh', async (req, res) => {
  const token = String(req.body?.refresh_token || '');
  if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing refresh token' } });
  try {
    const decoded = verifyRefreshToken(token);
    const saved = await cacheGet<string>(`rt:${decoded.sub}`);
    if (saved && saved !== token) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Refresh token revoked' } });
    }
    const payload = { sub: decoded.sub, email: decoded.email, role: decoded.role, fullName: decoded.fullName };
    const nextAccess = signAccessToken(payload);
    const nextRefresh = signRefreshToken(payload);
    await cacheSet(`rt:${decoded.sub}`, nextRefresh, 7 * 86400);
    return res.json({ access_token: nextAccess, refresh_token: nextRefresh });
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid refresh token' } });
  }
});

authRouter.post('/logout', requireAuth, async (req: AuthRequest, res) => {
  await cacheDel(`rt:${req.user!.sub}`);
  return res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.sub },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      avatarUrl: true,
      isActive: true,
      createdAt: true,
      streak: true,
      badges: { include: { badge: true } },
    },
  });
  if (!user) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
  return res.json(user);
});
