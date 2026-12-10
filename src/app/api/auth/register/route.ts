import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, setAuthCookie, signToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = (body.name || '').trim();
    const rawUsername = (body.username || '').trim().toLowerCase();
    const rawEmail = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    const cleanUsername =
      rawUsername ||
      (rawEmail
        ? rawEmail.split('@')[0].replace(/[^a-z0-9_.-]/g, '') +
          '_' +
          Math.random().toString(36).slice(2, 6)
        : '');

    if (!cleanUsername || !password || !name) {
      return NextResponse.json(
        { error: 'Name, username/email, and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username: cleanUsername },
          ...(rawEmail ? [{ email: rawEmail }] : []),
        ],
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Username or email is already registered. Please choose another.' },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        username: cleanUsername,
        email: rawEmail || null,
        name,
        password: hashedPassword,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
    });

    const token = signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      role: 'STUDENT',
    });

    const response = NextResponse.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
      },
    });

    setAuthCookie(response, token);
    return response;
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
