import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { id } = await params;

    const exam = await prisma.exam.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        teacherId: true,
        classroomId: true,
        mcqMarks: true,
        negativeMarks: true,
        cqTotalMarks: true,
        durationMinutes: true,
        classroom: {
          select: { id: true, name: true, subject: true, teacherId: true },
        },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }

    if (
      user.role !== 'ADMIN' &&
      exam.teacherId !== user.userId &&
      exam.classroom?.teacherId !== user.userId
    ) {
      return NextResponse.json({ error: 'Forbidden: You do not own this examination' }, { status: 403 });
    }

    const submissions = await prisma.submission.findMany({
      where: { examId: id },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
          },
        },
        _count: {
          select: {
            cqFiles: true,
            cqEvaluations: true,
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return NextResponse.json({ exam, submissions });
  } catch (error: any) {
    console.error('List submissions error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch submissions' }, { status: 500 });
  }
}
