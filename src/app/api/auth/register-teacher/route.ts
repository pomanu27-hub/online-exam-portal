import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, setAuthCookie, signToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const confirmPassword = body.confirmPassword;
    const institution = body.institution ? String(body.institution).trim() : null;
    const phone = body.phone ? String(body.phone).trim() : null;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Full name, email address, and password are required' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Please provide a valid email address' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match' },
        { status: 400 }
      );
    }

    const existingEmail = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username: email }],
      },
    });

    if (existingEmail) {
      return NextResponse.json(
        { error: 'An account with this email address already exists.' },
        { status: 409 }
      );
    }

    // Derive unique username
    let baseUsername = email.split('@')[0].replace(/[^a-z0-9_.-]/g, '') || 'teacher';
    let uniqueUsername = baseUsername;
    const usernameConflict = await prisma.user.findUnique({ where: { username: uniqueUsername } });
    if (usernameConflict) {
      uniqueUsername = `${baseUsername}_${Date.now().toString().slice(-4)}`;
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        username: uniqueUsername,
        email,
        name,
        password: hashedPassword,
        role: 'TEACHER',
        status: 'ACTIVE',
        institution: institution || null,
        phone: phone || null,
      },
    });

    const token = signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      role: 'TEACHER',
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
        institution: user.institution,
        phone: user.phone,
      },
    });

    setAuthCookie(response, token);
    return response;
  } catch (error: any) {
    console.error('Teacher registration error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
