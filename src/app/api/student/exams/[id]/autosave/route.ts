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
          select: { durationMinutes: true },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No active exam session found' }, { status: 404 });
    }

    if (submission.status !== 'IN_PROGRESS') {
      return NextResponse.json({
        timeExpired: true,
        status: submission.status,
        message: 'Exam is already submitted',
      });
    }

    // Check server timer
    const startedTime = new Date(submission.startedAt).getTime();
    const totalAllowedMs = submission.exam.durationMinutes * 60 * 1000;
    const elapsedMs = Date.now() - startedTime;
    const graceMs = 30 * 1000; // 30s grace period for autosave
    const remainingSeconds = Math.max(0, Math.floor((totalAllowedMs - elapsedMs) / 1000));

    if (elapsedMs > totalAllowedMs + graceMs) {
      return NextResponse.json({
        timeExpired: true,
        remainingSeconds: 0,
        message: 'Time has expired for this exam',
      });
    }

    // Update autosaved state
    await prisma.submission.update({
      where: { id: submission.id },
      data: {
        answersJson: JSON.stringify(answers || {}),
        markedForReviewJson: JSON.stringify(markedForReview || []),
      },
    });

    return NextResponse.json({
      success: true,
      remainingSeconds,
      timeExpired: remainingSeconds <= 0,
    });
  } catch (error: any) {
    console.error('Autosave error:', error);
    return NextResponse.json({ error: error.message || 'Autosave failed' }, { status: 500 });
  }
}
