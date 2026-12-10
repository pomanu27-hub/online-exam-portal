import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  allocateUniqueInvitationToken,
  allocateUniqueJoinCode,
} from '@/lib/classroomCode';
import {
  createSignedReadUrl,
  deleteFromPrivateStorage,
  normalizeStorageRef,
} from '@/lib/storage';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const { id } = await params;
    const classroom = await prisma.classroom.findUnique({
      where: { id },
      include: {
        teacher: {
          select: { id: true, name: true, email: true, institution: true, phone: true },
        },
        members: {
          include: {
            student: {
              select: {
                id: true,
                name: true,
                username: true,
                email: true,
                phone: true,
                institution: true,
                createdAt: true,
                submissions: {
                  where: { exam: { classroomId: id } },
                  select: {
                    id: true,
                    examId: true,
                    status: true,
                    totalScore: true,
                    submittedAt: true,
                  },
                },
              },
            },
          },
          orderBy: { joinedAt: 'desc' },
        },
        announcements: {
          include: {
            teacher: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        exams: {
          orderBy: { createdAt: 'desc' },
          include: {
            _count: {
              select: {
                mcqQuestions: true,
                cqQuestions: true,
                submissions: true,
              },
            },
            submissions: {
              include: {
                student: { select: { id: true, name: true, username: true, email: true } },
              },
              orderBy: { submittedAt: 'desc' },
            },
          },
        },
      },
    });

    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    // Strict ownership enforcement: teachers cannot access other teachers' classrooms
    if (user.role !== 'ADMIN' && classroom.teacherId !== user.userId) {
      return NextResponse.json(
        { error: 'Forbidden: You do not own this classroom.' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      classroom: {
        ...classroom,
        imageUrl: classroom.imageUrl ? await createSignedReadUrl(classroom.imageUrl, 3600) : null,
      },
    });
  } catch (error: any) {
    console.error('Get teacher classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch classroom' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await prisma.classroom.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    if (user.role !== 'ADMIN' && existing.teacherId !== user.userId) {
      return NextResponse.json(
        { error: 'Forbidden: You do not own this classroom.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const updateData: any = {};

    if (body.name !== undefined) {
      if (!String(body.name).trim()) {
        return NextResponse.json({ error: 'Classroom name cannot be empty' }, { status: 400 });
      }
      updateData.name = String(body.name).trim();
    }
    if (body.subject !== undefined) {
      if (!String(body.subject).trim()) {
        return NextResponse.json({ error: 'Subject cannot be empty' }, { status: 400 });
      }
      updateData.subject = String(body.subject).trim();
    }
    if (body.description !== undefined) {
      updateData.description = body.description ? String(body.description).trim() : null;
    }
    if (body.grade !== undefined) {
      updateData.grade = body.grade ? String(body.grade).trim() : null;
    }
    if (body.institution !== undefined) {
      updateData.institution = body.institution ? String(body.institution).trim() : null;
    }
    if (body.imageUrl !== undefined) {
      updateData.imageUrl = normalizeStorageRef(body.imageUrl);
    }
    if (body.approvalRequired !== undefined) {
      updateData.approvalRequired = Boolean(body.approvalRequired);
    }
    if (body.joiningEnabled !== undefined) {
      updateData.joiningEnabled = Boolean(body.joiningEnabled);
    }
    if (body.status !== undefined) {
      updateData.status = body.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';
    }

    if (body.action === 'regenerate_code') {
      updateData.joinCode = await allocateUniqueJoinCode(
        updateData.subject || existing.subject
      );
    }
    if (body.action === 'revoke_link') {
      updateData.invitationToken = await allocateUniqueInvitationToken();
    }

    const updated = await prisma.classroom.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ classroom: updated });
  } catch (error: any) {
    console.error('Update classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update classroom' }, { status: 500 });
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

    const { id } = await params;
    const existing = await prisma.classroom.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    if (user.role !== 'ADMIN' && existing.teacherId !== user.userId) {
      return NextResponse.json(
        { error: 'Forbidden: You do not own this classroom.' },
        { status: 403 }
      );
    }

    await prisma.classroom.delete({ where: { id } });
    if (existing.imageUrl) {
      await deleteFromPrivateStorage(existing.imageUrl);
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete classroom' }, { status: 500 });
  }
}
