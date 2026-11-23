import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { comparePassword, hashPassword, setAuthCookie, signToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, password, name } = await req.json();

    if (!username || !password || !name) {
      return NextResponse.json(
        { error: 'Username, password and name are required' },
        { status: 400 }
      );
    }

    const cleanUsername = username.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Username already taken. Please choose another.' },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        username: cleanUsername,
        name: name.trim(),
        password: hashedPassword,
        role: 'STUDENT',
      },
    });

    const token = signToken({
      userId: user.id,
      username: user.username,
      name: user.name,
      role: 'STUDENT',
    });

    const response = NextResponse.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      },
    });

    setAuthCookie(response, token);
    return response;
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
