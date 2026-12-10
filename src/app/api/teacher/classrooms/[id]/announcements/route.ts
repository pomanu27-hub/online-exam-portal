import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const { id: classroomId } = await params;
    const classroom = await prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (user.role !== 'ADMIN' && classroom.teacherId !== user.userId) {
      return NextResponse.json({ error: 'Forbidden: You do not own this classroom' }, { status: 403 });
    }

    const body = await req.json();
    const title = (body.title || '').trim();
    const content = (body.content || '').trim();

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Announcement title and content are required' },
        { status: 400 }
      );
    }

    const announcement = await prisma.classroomAnnouncement.create({
      data: {
        classroomId,
        teacherId: user.userId,
        title,
        content,
      },
      include: {
        teacher: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ announcement });
  } catch (error: any) {
    console.error('Create announcement error:', error);
    return NextResponse.json({ error: error.message || 'Failed to post announcement' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const { id: classroomId } = await params;
    const classroom = await prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (user.role !== 'ADMIN' && classroom.teacherId !== user.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const announcementId = searchParams.get('announcementId');
    if (!announcementId) {
      return NextResponse.json({ error: 'announcementId is required' }, { status: 400 });
    }

    await prisma.classroomAnnouncement.deleteMany({
      where: { id: announcementId, classroomId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete announcement error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete announcement' }, { status: 500 });
  }
}
