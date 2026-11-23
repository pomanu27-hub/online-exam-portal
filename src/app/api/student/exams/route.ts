import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const exams = await prisma.exam.findMany({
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
        createdAt: true,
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
    });

    const formattedExams = exams.map((exam) => {
      const submission = exam.submissions[0] || null;
      return {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        mcqMarks: exam.mcqMarks,
        negativeMarks: exam.negativeMarks,
        cqTotalMarks: exam.cqTotalMarks,
        totalMcq: exam._count.mcqQuestions,
        totalCq: exam._count.cqQuestions,
        createdAt: exam.createdAt,
        submission: submission
          ? {
              id: submission.id,
              status: submission.status,
              startedAt: submission.startedAt,
              submittedAt: submission.submittedAt,
              mcqScore: submission.mcqScore,
              cqScore: submission.cqScore,
              totalScore: submission.totalScore,
            }
          : null,
      };
    });

    return NextResponse.json({ exams: formattedExams });
  } catch (error: any) {
    console.error('Student exams list error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch exams' }, { status: 500 });
  }
}
