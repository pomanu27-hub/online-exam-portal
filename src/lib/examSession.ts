import { prisma } from './prisma';
import { calculateMcqScore } from './scoring';

export const SERVER_GRACE_MS = 15 * 1000; // 15 seconds network grace period

export function getExamTiming(
  startedAt: Date,
  durationMinutes: number,
  nowMs = Date.now(),
  examEndTime?: Date | null
) {
  const startedMs = new Date(startedAt).getTime();
  const durationDeadlineMs = startedMs + durationMinutes * 60 * 1000;
  let effectiveDeadlineMs = durationDeadlineMs;

  if (examEndTime) {
    effectiveDeadlineMs = Math.min(durationDeadlineMs, new Date(examEndTime).getTime());
  }

  const remainingSeconds = Math.max(0, Math.floor((effectiveDeadlineMs - nowMs) / 1000));
  const isExpired = nowMs >= effectiveDeadlineMs;
  const isHardExpired = nowMs > effectiveDeadlineMs + SERVER_GRACE_MS;

  return {
    remainingSeconds,
    isExpired,
    isHardExpired,
    deadlineAt: new Date(effectiveDeadlineMs),
  };
}

export type SubmissionReason =
  | 'MANUAL_SUBMIT'
  | 'TIME_EXPIRED'
  | 'EXAM_LOCKDOWN_VIOLATION';

/**
 * Formats the violation warning shown to students. Uses custom message if provided,
 * falling back to the standard rule text.
 */
export function formatLockdownWarning(
  violationCount: number,
  maxViolations: number,
  customMessage?: string | null
): string {
  if (violationCount >= maxViolations) {
    return maxViolations === 2
      ? 'Your examination has been automatically submitted because you violated the examination rules twice.'
      : `Your examination has been automatically submitted because you reached the maximum limit of ${maxViolations} examination rule violations.`;
  }

  const baseText =
    customMessage && customMessage.trim()
      ? customMessage.trim()
      : violationCount === 1 && maxViolations === 2
      ? 'You have left the examination environment. If you do this again, your examination will be automatically submitted and terminated.'
      : `You have left the examination environment (${maxViolations - violationCount} warning(s) remaining before automatic submission).`;

  return `Warning ${violationCount}/${maxViolations}: ${baseText}`;
}

/**
 * Finalizes an IN_PROGRESS submission atomically using either passed answers (if within deadline
 * or terminating immediately with client state) or previously autosaved answers.
 */
export async function finalizeSubmissionOnServer(
  submissionId: string,
  submittedAnswers?: Record<string, string>,
  reason: SubmissionReason = 'MANUAL_SUBMIT'
) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      exam: {
        include: {
          mcqQuestions: { orderBy: { questionNumber: 'asc' } },
          cqQuestions: true,
        },
      },
    },
  });

  if (!submission) {
    throw new Error('Submission not found');
  }

  if (submission.status !== 'IN_PROGRESS') {
    return {
      submission,
      alreadySubmitted: true,
      hasCq: submission.exam.cqQuestions.length > 0,
      autoFinalizedByDeadline: submission.submissionReason === 'TIME_EXPIRED',
    };
  }

  const exam = submission.exam;
  const timing = getExamTiming(
    submission.startedAt,
    exam.durationMinutes,
    Date.now(),
    exam.endTime
  );

  let rawAnswers: Record<string, string> = {};
  if (
    (!timing.isHardExpired || reason === 'EXAM_LOCKDOWN_VIOLATION') &&
    submittedAnswers &&
    Object.keys(submittedAnswers).length > 0
  ) {
    rawAnswers = submittedAnswers;
  } else if (submission.answersJson) {
    try {
      rawAnswers = JSON.parse(submission.answersJson);
    } catch {
      rawAnswers = {};
    }
  }

  const formattedAnswers: Record<number, string> = {};
  for (const [k, v] of Object.entries(rawAnswers)) {
    const qNum = parseInt(k, 10);
    if (!isNaN(qNum) && typeof v === 'string' && v.trim()) {
      formattedAnswers[qNum] = v.trim().toUpperCase();
    }
  }

  const scoringResult = calculateMcqScore(
    exam.mcqQuestions.map((q) => ({
      questionNumber: q.questionNumber,
      correctOption: q.correctOption,
    })),
    formattedAnswers,
    {
      marksPerCorrect: exam.mcqMarks,
      negativeMarksPerWrong: exam.negativeMarks,
    }
  );

  const hasCq = exam.cqQuestions.length > 0;
  const newStatus = hasCq ? 'SUBMITTED' : 'GRADED';
  const effectiveReason: SubmissionReason =
    reason === 'EXAM_LOCKDOWN_VIOLATION'
      ? 'EXAM_LOCKDOWN_VIOLATION'
      : timing.isHardExpired
      ? 'TIME_EXPIRED'
      : reason;
  const now = new Date();
  const submittedAt =
    effectiveReason === 'TIME_EXPIRED' ? timing.deadlineAt : now;

  // Atomic conditional update ensures repeated/concurrent submit calls never duplicate or overwrite
  const claim = await prisma.submission.updateMany({
    where: { id: submission.id, status: 'IN_PROGRESS' },
    data: {
      answersJson: JSON.stringify(formattedAnswers),
      submittedAt,
      status: newStatus,
      submissionReason: effectiveReason,
      terminatedAt: effectiveReason === 'EXAM_LOCKDOWN_VIOLATION' ? now : null,
      mcqScore: scoringResult.finalScore,
      mcqCorrect: scoringResult.correctCount,
      mcqWrong: scoringResult.wrongCount,
      mcqSkipped: scoringResult.skippedCount,
      cqScore: hasCq ? null : 0,
      totalScore: scoringResult.finalScore,
    },
  });

  if (claim.count === 0) {
    const existing = await prisma.submission.findUnique({ where: { id: submission.id } });
    return {
      submission: existing || submission,
      alreadySubmitted: true,
      hasCq,
      autoFinalizedByDeadline: existing?.submissionReason === 'TIME_EXPIRED',
    };
  }

  const updatedSubmission = await prisma.submission.findUnique({
    where: { id: submission.id },
  });

  return {
    submission: updatedSubmission!,
    scoring: scoringResult,
    hasCq,
    alreadySubmitted: false,
    autoFinalizedByDeadline: effectiveReason === 'TIME_EXPIRED',
  };
}
