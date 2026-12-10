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

    const updated = await prisma.classroom.update({
      where: { id },
      data: {
        ...(body.status !== undefined ? { status: body.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE' } : {}),
        ...(body.joiningEnabled !== undefined ? { joiningEnabled: Boolean(body.joiningEnabled) } : {}),
      },
    });

    return NextResponse.json({ classroom: updated });
  } catch (error: any) {
    console.error('Admin patch classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update classroom' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Platform Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    await prisma.classroom.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Admin delete classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete classroom' }, { status: 500 });
  }
}
