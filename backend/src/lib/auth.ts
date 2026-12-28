import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { RoleName } from '@prisma/client';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-production-32chars';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production-32chars';

export type JwtUser = {
  sub: string;
  email: string;
  role: RoleName;
  fullName: string;
};

export interface AuthRequest extends Request {
  user?: JwtUser;
}

export function signAccessToken(user: JwtUser): string {
  return jwt.sign(user, ACCESS_SECRET, { expiresIn: '2h' });
}

export function signRefreshToken(user: JwtUser): string {
  return jwt.sign({ ...user, jti: crypto.randomUUID() }, REFRESH_SECRET, { expiresIn: '7d' });
}

export function verifyAccessToken(token: string): JwtUser {
  return jwt.verify(token, ACCESS_SECRET) as JwtUser;
}

export function verifyRefreshToken(token: string): JwtUser & { jti: string } {
  return jwt.verify(token, REFRESH_SECRET) as JwtUser & { jti: string };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing bearer token' } });
  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } });
  }
}

export function requireRole(...roles: RoleName[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: `Requires role: ${roles.join(' or ')}` } });
    }
    return next();
  };
}
