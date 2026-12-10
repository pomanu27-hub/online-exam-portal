import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { finalizeSubmissionOnServer } from '@/lib/examSession';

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
    const body = await req.json().catch(() => ({}));
    const answers = body.answers || {};

    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No active submission found' }, { status: 404 });
    }

    if (submission.status !== 'IN_PROGRESS') {
      return NextResponse.json(
        { error: 'Exam has already been submitted', status: submission.status },
        { status: 400 }
      );
    }

    const result = await finalizeSubmissionOnServer(submission.id, answers);

    return NextResponse.json({
      success: true,
      submission: result.submission,
      scoring: result.scoring,
      hasCq: result.hasCq,
      autoFinalizedByDeadline: result.autoFinalizedByDeadline,
    });
  } catch (error: any) {
    console.error('Submit exam error:', error);
    return NextResponse.json({ error: error.message || 'Submission failed' }, { status: 500 });
  }
}
