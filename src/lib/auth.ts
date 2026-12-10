import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from './prisma';

const DEV_FALLBACK_SECRET = 'dev-only-exam-secret-change-in-production';
const COOKIE_NAME = 'exam_auth_token';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
    throw new Error('JWT_SECRET environment variable must be set (at least 16 characters) in production.');
  }
  return secret || DEV_FALLBACK_SECRET;
}

export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';

export interface TokenPayload {
  userId: string;
  username: string;
  email?: string | null;
  name: string;
  role: UserRole;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    return null;
  }
}

export async function getCurrentUser(req: NextRequest): Promise<TokenPayload | null> {
  const cookie = req.cookies.get(COOKIE_NAME);
  let token = cookie?.value;

  if (!token) {
    const authHeader = req.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }

  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
      role: true,
      status: true,
    },
  });

  if (!user || user.status === 'SUSPENDED') return null;

  return {
    userId: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
  };
}

export function setAuthCookie(response: NextResponse, token: string) {
  const isHttpsProd =
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIE !== 'true';
  response.cookies.set({
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
    sameSite: 'lax',
    secure: isHttpsProd,
  });
}

export function clearAuthCookie(response: NextResponse) {
  response.cookies.set({
    name: COOKIE_NAME,
    value: '',
    httpOnly: true,
    path: '/',
    maxAge: 0,
  });
}
