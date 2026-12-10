import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Platform Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const status = body.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE';

    if (id === user.userId && status === 'SUSPENDED') {
      return NextResponse.json(
        { error: 'You cannot suspend your own administrator account.' },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        status: true,
        institution: true,
        phone: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error: any) {
    console.error('Admin update user error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update user' }, { status: 500 });
  }
}
