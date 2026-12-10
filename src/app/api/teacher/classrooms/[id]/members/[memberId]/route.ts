import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const { id: classroomId, memberId } = await params;
    const classroom = await prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (user.role !== 'ADMIN' && classroom.teacherId !== user.userId) {
      return NextResponse.json({ error: 'Forbidden: You do not own this classroom' }, { status: 403 });
    }

    const body = await req.json();
    const status = body.status;
    if (status !== 'APPROVED' && status !== 'REJECTED' && status !== 'PENDING') {
      return NextResponse.json({ error: 'Invalid membership status' }, { status: 400 });
    }

    const updated = await prisma.classroomMember.update({
      where: { id: memberId },
      data: { status },
      include: {
        student: { select: { id: true, name: true, username: true, email: true } },
      },
    });

    return NextResponse.json({ member: updated });
  } catch (error: any) {
    console.error('Update member status error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update member' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const { id: classroomId, memberId } = await params;
    const classroom = await prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (user.role !== 'ADMIN' && classroom.teacherId !== user.userId) {
      return NextResponse.json({ error: 'Forbidden: You do not own this classroom' }, { status: 403 });
    }

    await prisma.classroomMember.deleteMany({
      where: { id: memberId, classroomId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Remove classroom member error:', error);
    return NextResponse.json({ error: error.message || 'Failed to remove member' }, { status: 500 });
  }
}
