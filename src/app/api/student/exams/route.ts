import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const approvedMemberships = await prisma.classroomMember.findMany({
      where: {
        studentId: user.userId,
        status: 'APPROVED',
        classroom: { status: 'ACTIVE' },
      },
      select: { classroomId: true },
    });

    const classroomIds = approvedMemberships.map((m) => m.classroomId);

    const exams =
      classroomIds.length > 0
        ? await prisma.exam.findMany({
            where: {
              status: 'PUBLISHED',
              classroomId: { in: classroomIds },
            },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              title: true,
              description: true,
              classroomId: true,
              startTime: true,
              endTime: true,
              durationMinutes: true,
              mcqMarks: true,
              negativeMarks: true,
              cqTotalMarks: true,
              createdAt: true,
              classroom: {
                select: { id: true, name: true, subject: true },
              },
              _count: {
                select: {
                  mcqQuestions: true,
                  cqQuestions: true,
                },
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
          })
        : [];

    const formattedExams = exams.map((exam) => {
      const submission = exam.submissions[0] || null;
      return {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        classroomId: exam.classroomId,
        classroom: exam.classroom,
        startTime: exam.startTime,
        endTime: exam.endTime,
        durationMinutes: exam.durationMinutes,
        mcqMarks: exam.mcqMarks,
        negativeMarks: exam.negativeMarks,
        cqTotalMarks: exam.cqTotalMarks,
        totalMcq: exam._count.mcqQuestions,
        totalCq: exam._count.cqQuestions,
        createdAt: exam.createdAt,
        submission,
      };
    });

    return NextResponse.json({ exams: formattedExams });
  } catch (error: any) {
    console.error('Student exams list error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch exams' }, { status: 500 });
  }
}
