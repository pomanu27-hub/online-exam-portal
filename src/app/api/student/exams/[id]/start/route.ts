import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const exam = await prisma.exam.findUnique({
      where: { id },
    });

    if (!exam || exam.status !== 'PUBLISHED') {
      return NextResponse.json({ error: 'Exam not available' }, { status: 404 });
    }

    // Check existing submission
    const existingSubmission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
    });

    if (existingSubmission) {
      if (existingSubmission.status === 'SUBMITTED' || existingSubmission.status === 'GRADED') {
        return NextResponse.json(
          { error: 'You have already taken and submitted this exam.' },
          { status: 400 }
        );
      }
      // Already in progress, calculate remaining time
      const startedTime = new Date(existingSubmission.startedAt).getTime();
      const totalAllowedMs = exam.durationMinutes * 60 * 1000;
      const elapsedMs = Date.now() - startedTime;
      const remainingSeconds = Math.max(0, Math.floor((totalAllowedMs - elapsedMs) / 1000));

      return NextResponse.json({
        submission: existingSubmission,
        remainingSeconds,
      });
    }

    // Create new submission session
    const submission = await prisma.submission.create({
      data: {
        examId: id,
        studentId: user.userId,
        startedAt: new Date(),
        status: 'IN_PROGRESS',
        answersJson: JSON.stringify({}),
        markedForReviewJson: JSON.stringify([]),
      },
    });

    const remainingSeconds = exam.durationMinutes * 60;

    return NextResponse.json({
      submission,
      remainingSeconds,
    });
  } catch (error: any) {
    console.error('Start exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to start exam' }, { status: 500 });
  }
}
