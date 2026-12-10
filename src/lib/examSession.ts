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

/**
 * Finalizes an IN_PROGRESS submission using either passed answers (if within deadline)
 * or previously autosaved answers (if deadline passed).
 */
export async function finalizeSubmissionOnServer(
  submissionId: string,
  submittedAnswers?: Record<string, string>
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
    return { submission, alreadySubmitted: true };
  }

  const exam = submission.exam;
  const timing = getExamTiming(
    submission.startedAt,
    exam.durationMinutes,
    Date.now(),
    exam.endTime
  );

  let rawAnswers: Record<string, string> = {};
  if (!timing.isHardExpired && submittedAnswers && Object.keys(submittedAnswers).length > 0) {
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
  const submittedAt = timing.isHardExpired ? timing.deadlineAt : new Date();

  const updatedSubmission = await prisma.submission.update({
    where: { id: submission.id },
    data: {
      answersJson: JSON.stringify(formattedAnswers),
      submittedAt,
      status: newStatus,
      mcqScore: scoringResult.finalScore,
      mcqCorrect: scoringResult.correctCount,
      mcqWrong: scoringResult.wrongCount,
      mcqSkipped: scoringResult.skippedCount,
      cqScore: hasCq ? null : 0,
      totalScore: scoringResult.finalScore,
    },
  });

  return {
    submission: updatedSubmission,
    scoring: scoringResult,
    hasCq,
    alreadySubmitted: false,
    autoFinalizedByDeadline: timing.isHardExpired,
  };
}
