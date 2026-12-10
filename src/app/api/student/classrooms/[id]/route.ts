import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createSignedReadUrl } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: classroomId } = await params;

    const membership = await prisma.classroomMember.findUnique({
      where: {
        classroomId_studentId: {
          classroomId,
          studentId: user.userId,
        },
      },
    });

    if (!membership || membership.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Forbidden: You are not enrolled in this classroom.' },
        { status: 403 }
      );
    }

    const classroom = await prisma.classroom.findUnique({
      where: { id: classroomId },
      select: {
        id: true,
        name: true,
        subject: true,
        description: true,
        grade: true,
        institution: true,
        imageUrl: true,
        status: true,
        createdAt: true,
        teacher: {
          select: { id: true, name: true, institution: true },
        },
        announcements: {
          include: {
            teacher: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        exams: {
          where: { status: 'PUBLISHED' },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            description: true,
            durationMinutes: true,
            mcqMarks: true,
            negativeMarks: true,
            cqTotalMarks: true,
            startTime: true,
            endTime: true,
            createdAt: true,
            _count: {
              select: { mcqQuestions: true, cqQuestions: true },
            },
            submissions: {
              where: { studentId: user.userId },
              select: {
                id: true,
                status: true,
                startedAt: true,
                submittedAt: true,
                mcqScore: true,
                cqScore: true,
                totalScore: true,
              },
            },
          },
        },
        _count: {
          select: {
            members: { where: { status: 'APPROVED' } },
          },
        },
      },
    });

    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    const now = Date.now();
    const formattedExams = classroom.exams.map((ex) => {
      const sub = ex.submissions[0] || null;
      const isUpcoming = Boolean(ex.startTime && now < new Date(ex.startTime).getTime());
      const isExpired = Boolean(ex.endTime && now > new Date(ex.endTime).getTime());
      return {
        id: ex.id,
        title: ex.title,
        description: ex.description,
        durationMinutes: ex.durationMinutes,
        mcqMarks: ex.mcqMarks,
        negativeMarks: ex.negativeMarks,
        cqTotalMarks: ex.cqTotalMarks,
        totalMcq: ex._count.mcqQuestions,
        totalCq: ex._count.cqQuestions,
        startTime: ex.startTime,
        endTime: ex.endTime,
        isUpcoming,
        isExpired,
        submission: sub,
      };
    });

    return NextResponse.json({
      classroom: {
        ...classroom,
        imageUrl: classroom.imageUrl ? await createSignedReadUrl(classroom.imageUrl, 3600) : null,
        exams: formattedExams,
      },
    });
  } catch (error: any) {
    console.error('Get student classroom error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load classroom' }, { status: 500 });
  }
}
