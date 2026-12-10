import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  allocateUniqueInvitationToken,
  allocateUniqueJoinCode,
} from '@/lib/classroomCode';
import { createSignedReadUrl, normalizeStorageRef } from '@/lib/storage';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const classrooms = await prisma.classroom.findMany({
      where: user.role === 'ADMIN' ? undefined : { teacherId: user.userId },
      orderBy: { createdAt: 'desc' },
      include: {
        teacher: {
          select: { id: true, name: true, email: true, institution: true },
        },
        _count: {
          select: {
            members: { where: { status: 'APPROVED' } },
            exams: true,
            announcements: true,
          },
        },
        members: {
          where: { status: 'PENDING' },
          select: { id: true },
        },
      },
    });

    const formatted = await Promise.all(
      classrooms.map(async (c) => ({
        ...c,
        imageUrl: c.imageUrl ? await createSignedReadUrl(c.imageUrl, 3600) : null,
        pendingMembersCount: c.members.length,
        members: undefined,
      }))
    );

    return NextResponse.json({ classrooms: formatted });
  } catch (error: any) {
    console.error('List teacher classrooms error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch classrooms' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const body = await req.json();
    const {
      name,
      subject,
      description,
      grade,
      institution,
      imageUrl,
      approvalRequired = false,
      joiningEnabled = true,
      status = 'ACTIVE',
    } = body;

    if (!name || !name.trim() || !subject || !subject.trim()) {
      return NextResponse.json(
        { error: 'Classroom name and subject are required' },
        { status: 400 }
      );
    }

    const joinCode = await allocateUniqueJoinCode(subject);
    const invitationToken = await allocateUniqueInvitationToken();

    const classroom = await prisma.classroom.create({
      data: {
        name: name.trim(),
        subject: subject.trim(),
        description: description?.trim() || null,
        grade: grade?.trim() || null,
        institution: institution?.trim() || null,
        imageUrl: normalizeStorageRef(imageUrl),
        teacherId: user.userId,
        joinCode,
        invitationToken,
        approvalRequired: Boolean(approvalRequired),
        joiningEnabled: Boolean(joiningEnabled),
        status: status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
      },
      include: {
        teacher: {
          select: { id: true, name: true, email: true, institution: true },
        },
        _count: {
          select: {
            members: { where: { status: 'APPROVED' } },
            exams: true,
            announcements: true,
          },
        },
      },
    });

    return NextResponse.json({ classroom: { ...classroom, pendingMembersCount: 0 } });
  } catch (error: any) {
    console.error('Create classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create classroom' }, { status: 500 });
  }
}
