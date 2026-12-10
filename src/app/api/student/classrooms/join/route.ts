import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { findClassroomByCodeOrToken } from '@/lib/classroomCode';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized: Please sign in first' }, { status: 401 });
    }

    if (user.role !== 'STUDENT') {
      return NextResponse.json(
        { error: 'Only student accounts can join classrooms.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawCode = typeof body.codeOrToken === 'string' ? body.codeOrToken : body.code || '';

    if (!rawCode.trim()) {
      return NextResponse.json(
        { error: 'Please enter a classroom joining code or invitation link.' },
        { status: 400 }
      );
    }

    const classroom = await findClassroomByCodeOrToken(rawCode);
    if (!classroom) {
      return NextResponse.json(
        { error: 'Invalid classroom code or invitation link.' },
        { status: 404 }
      );
    }

    if (classroom.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'This classroom is archived and no longer accepting students.' },
        { status: 403 }
      );
    }

    if (!classroom.joiningEnabled) {
      return NextResponse.json(
        { error: 'Joining is currently disabled for this classroom.' },
        { status: 403 }
      );
    }

    const existing = await prisma.classroomMember.findUnique({
      where: {
        classroomId_studentId: {
          classroomId: classroom.id,
          studentId: user.userId,
        },
      },
    });

    if (existing) {
      if (existing.status === 'APPROVED') {
        return NextResponse.json(
          { error: 'You are already enrolled in this classroom.', classroomId: classroom.id },
          { status: 409 }
        );
      }
      if (existing.status === 'PENDING') {
        return NextResponse.json(
          { error: 'Your join request is already pending teacher approval.', classroomId: classroom.id },
          { status: 409 }
        );
      }
      if (existing.status === 'REJECTED') {
        return NextResponse.json(
          { error: 'Your request to join this classroom was declined by the teacher.' },
          { status: 403 }
        );
      }
    }

    const initialStatus = classroom.approvalRequired ? 'PENDING' : 'APPROVED';

    const membership = await prisma.classroomMember.create({
      data: {
        classroomId: classroom.id,
        studentId: user.userId,
        status: initialStatus,
      },
    });

    return NextResponse.json({
      success: true,
      status: membership.status,
      classroom: {
        id: classroom.id,
        name: classroom.name,
        subject: classroom.subject,
      },
      message:
        membership.status === 'PENDING'
          ? 'Join request sent! Waiting for teacher approval.'
          : `Successfully joined ${classroom.name}!`,
    });
  } catch (error: any) {
    console.error('Join classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to join classroom' }, { status: 500 });
  }
}
