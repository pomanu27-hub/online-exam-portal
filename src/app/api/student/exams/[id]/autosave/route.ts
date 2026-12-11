import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { finalizeSubmissionOnServer, getExamTiming } from '@/lib/examSession';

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
    const body = await req.json();
    const { answers, markedForReview } = body;

    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
      include: {
        exam: {
          select: { durationMinutes: true, endTime: true },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No active exam session found' }, { status: 404 });
    }

    if (submission.status !== 'IN_PROGRESS') {
      return NextResponse.json({
        timeExpired: true,
        terminated: submission.submissionReason === 'EXAM_LOCKDOWN_VIOLATION',
        submissionReason: submission.submissionReason,
        violationCount: submission.violationCount,
        status: submission.status,
        message: 'Exam is already submitted',
      });
    }

    const timing = getExamTiming(
      submission.startedAt,
      submission.exam.durationMinutes,
      Date.now(),
      submission.exam.endTime
    );

    if (timing.isHardExpired) {
      await finalizeSubmissionOnServer(submission.id);
      return NextResponse.json({
        timeExpired: true,
        remainingSeconds: 0,
        message: 'Time has expired for this exam',
      });
    }

    await prisma.submission.update({
      where: { id: submission.id },
      data: {
        answersJson: JSON.stringify(answers || {}),
        markedForReviewJson: JSON.stringify(markedForReview || []),
      },
    });

    return NextResponse.json({
      success: true,
      remainingSeconds: timing.remainingSeconds,
      timeExpired: timing.isExpired,
    });
  } catch (error: any) {
    console.error('Autosave error:', error);
    return NextResponse.json({ error: error.message || 'Autosave failed' }, { status: 500 });
  }
}
