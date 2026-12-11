import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { authorizeStudentForClassroomExam } from '@/lib/classroomCode';
import {
  finalizeSubmissionOnServer,
  formatLockdownWarning,
  getExamTiming,
} from '@/lib/examSession';

const ALLOWED_VIOLATION_TYPES = new Set([
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'FULLSCREEN_EXIT',
  'PAGE_LEAVE',
  'APP_SWITCH',
]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: examId } = await params;
    const auth = await authorizeStudentForClassroomExam(user.userId, examId, {
      allowCompletedForResult: true,
    });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const rawType = String(body.violationType || 'TAB_SWITCH').toUpperCase();
    const violationType = ALLOWED_VIOLATION_TYPES.has(rawType) ? rawType : 'TAB_SWITCH';
    const episodeId = body.episodeId ? String(body.episodeId).slice(0, 64) : null;
    const rawDetails = body.details ? String(body.details).slice(0, 300) : '';
    const details = episodeId
      ? `[ep:${episodeId}]${rawDetails ? ` ${rawDetails}` : ''}`
      : rawDetails || null;

    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId,
          studentId: user.userId,
        },
      },
      include: {
        exam: {
          select: {
            id: true,
            durationMinutes: true,
            endTime: true,
            lockdownEnabled: true,
            maxViolations: true,
            lockdownWarningMessage: true,
            autoSubmitOnViolation: true,
          },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No active exam submission found' }, { status: 404 });
    }

    const exam = submission.exam;
    const maxViolations = Math.max(1, exam.maxViolations || 2);

    // Do not modify already-submitted exams; return authoritative state
    if (submission.status !== 'IN_PROGRESS') {
      return NextResponse.json({
        recorded: false,
        alreadySubmitted: true,
        terminated: submission.submissionReason === 'EXAM_LOCKDOWN_VIOLATION',
        submissionReason: submission.submissionReason,
        violationCount: submission.violationCount,
        maxViolations,
        message:
          submission.submissionReason === 'EXAM_LOCKDOWN_VIOLATION'
            ? formatLockdownWarning(
                Math.max(submission.violationCount, maxViolations),
                maxViolations,
                exam.lockdownWarningMessage
              )
            : 'Exam has already been submitted.',
        submission,
      });
    }

    if (!exam.lockdownEnabled) {
      return NextResponse.json({
        recorded: false,
        lockdownEnabled: false,
        terminated: false,
        violationCount: submission.violationCount,
        maxViolations,
      });
    }

    // Check deadline expiry first
    const timing = getExamTiming(
      submission.startedAt,
      exam.durationMinutes,
      Date.now(),
      exam.endTime
    );
    if (timing.isHardExpired) {
      const finalized = await finalizeSubmissionOnServer(submission.id, undefined, 'TIME_EXPIRED');
      return NextResponse.json({
        recorded: false,
        alreadySubmitted: true,
        timeExpired: true,
        terminated: false,
        submissionReason: 'TIME_EXPIRED',
        violationCount: submission.violationCount,
        maxViolations,
        submission: finalized.submission,
      });
    }

    // Persist latest client answers before counting violation so no work is lost on termination
    const clientAnswers =
      body.answers && typeof body.answers === 'object' ? body.answers : undefined;
    const clientMarked = Array.isArray(body.markedForReview)
      ? body.markedForReview
      : undefined;

    const txResult = await prisma.$transaction(async (tx) => {
      const current = await tx.submission.findUnique({
        where: { id: submission.id },
      });
      if (!current || current.status !== 'IN_PROGRESS') {
        return { alreadySubmitted: true, current };
      }

      // Deduplicate concurrent browser signals (e.g., blur + visibilitychange for one tab switch)
      if (episodeId) {
        const dup = await tx.examViolation.findFirst({
          where: {
            submissionId: submission.id,
            details: { startsWith: `[ep:${episodeId}]` },
          },
        });
        if (dup) {
          return { deduplicated: true, current };
        }
      }

      const updateData: any = {
        violationCount: { increment: 1 },
      };
      if (clientAnswers && Object.keys(clientAnswers).length > 0) {
        updateData.answersJson = JSON.stringify(clientAnswers);
      }
      if (clientMarked) {
        updateData.markedForReviewJson = JSON.stringify(clientMarked);
      }

      const updated = await tx.submission.update({
        where: { id: submission.id },
        data: updateData,
      });

      const violation = await tx.examViolation.create({
        data: {
          submissionId: submission.id,
          examId,
          studentId: user.userId,
          violationNumber: updated.violationCount,
          violationType,
          details,
        },
      });

      return { deduplicated: false, updated, violation };
    });

    if (txResult.alreadySubmitted && txResult.current) {
      return NextResponse.json({
        recorded: false,
        alreadySubmitted: true,
        terminated: txResult.current.submissionReason === 'EXAM_LOCKDOWN_VIOLATION',
        submissionReason: txResult.current.submissionReason,
        violationCount: txResult.current.violationCount,
        maxViolations,
      });
    }

    if (txResult.deduplicated && txResult.current) {
      return NextResponse.json({
        recorded: false,
        deduplicated: true,
        terminated: false,
        violationCount: txResult.current.violationCount,
        maxViolations,
        message: formatLockdownWarning(
          txResult.current.violationCount,
          maxViolations,
          exam.lockdownWarningMessage
        ),
      });
    }

    const updatedCount = txResult.updated!.violationCount;
    const shouldTerminate = updatedCount >= maxViolations && exam.autoSubmitOnViolation;

    if (shouldTerminate) {
      const finalized = await finalizeSubmissionOnServer(
        submission.id,
        clientAnswers,
        'EXAM_LOCKDOWN_VIOLATION'
      );

      return NextResponse.json({
        recorded: true,
        terminated: true,
        violationCount: updatedCount,
        maxViolations,
        submissionReason: 'EXAM_LOCKDOWN_VIOLATION',
        message: formatLockdownWarning(
          updatedCount,
          maxViolations,
          exam.lockdownWarningMessage
        ),
        submission: finalized.submission,
        scoring: finalized.scoring,
        violation: txResult.violation,
      });
    }

    return NextResponse.json({
      recorded: true,
      terminated: false,
      violationCount: updatedCount,
      maxViolations,
      message: formatLockdownWarning(
        updatedCount,
        maxViolations,
        exam.lockdownWarningMessage
      ),
      violation: txResult.violation,
    });
  } catch (error: any) {
    console.error('Exam violation error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to record violation' },
      { status: 500 }
    );
  }
}
