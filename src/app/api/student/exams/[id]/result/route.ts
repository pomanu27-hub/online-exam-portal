import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calculateMcqScore } from '@/lib/scoring';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
      include: {
        exam: {
          include: {
            mcqQuestions: {
              orderBy: { questionNumber: 'asc' },
            },
            cqQuestions: {
              orderBy: { questionNumber: 'asc' },
            },
          },
        },
        cqFiles: {
          orderBy: { uploadedAt: 'asc' },
        },
        cqEvaluations: true,
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No submission found for this exam' }, { status: 404 });
    }

    if (submission.status === 'IN_PROGRESS') {
      return NextResponse.json(
        { error: 'Exam is still in progress. Please submit the exam first.' },
        { status: 400 }
      );
    }

    const exam = submission.exam;
    const answers: Record<number, string> = submission.answersJson
      ? JSON.parse(submission.answersJson)
      : {};

    // Calculate score details with question review
    const scoringResult = calculateMcqScore(
      exam.mcqQuestions.map((q) => ({
        questionNumber: q.questionNumber,
        correctOption: q.correctOption,
      })),
      answers,
      {
        marksPerCorrect: exam.mcqMarks,
        negativeMarksPerWrong: exam.negativeMarks,
      }
    );

    // Merge explanation and details
    const reviewQuestions = exam.mcqQuestions.map((q) => {
      const detail = scoringResult.details.find((d) => d.questionNumber === q.questionNumber);
      return {
        questionNumber: q.questionNumber,
        numOptions: q.numOptions,
        studentAnswer: detail?.studentAnswer ?? null,
        correctAnswer: q.correctOption,
        isCorrect: detail?.isCorrect ?? false,
        isWrong: detail?.isWrong ?? false,
        isSkipped: detail?.isSkipped ?? true,
        marksAwarded: detail?.marksAwarded ?? 0,
        explanation: q.explanation,
      };
    });

    // CQ Review
    const cqReview = exam.cqQuestions.map((cq) => {
      const evaluation = submission.cqEvaluations.find(
        (e) => e.cqQuestionNumber === cq.questionNumber
      );
      const uploadedFiles = submission.cqFiles.filter(
        (f) => f.cqQuestionNumber === cq.questionNumber
      );

      return {
        questionNumber: cq.questionNumber,
        title: cq.title,
        maxMarks: cq.marks,
        isGraded: !!evaluation,
        marksAwarded: evaluation ? evaluation.marksAwarded : null,
        feedback: evaluation ? evaluation.feedback : null,
        files: uploadedFiles,
      };
    });

    const isCqPending =
      exam.cqQuestions.length > 0 &&
      cqReview.some((cq) => !cq.isGraded);

    return NextResponse.json({
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        mcqMarks: exam.mcqMarks,
        negativeMarks: exam.negativeMarks,
        cqTotalMarks: exam.cqTotalMarks,
      },
      submission: {
        id: submission.id,
        startedAt: submission.startedAt,
        submittedAt: submission.submittedAt,
        status: submission.status,
      },
      mcqStats: {
        totalQuestions: scoringResult.totalQuestions,
        answeredCount: scoringResult.answeredCount,
        correctCount: scoringResult.correctCount,
        wrongCount: scoringResult.wrongCount,
        skippedCount: scoringResult.skippedCount,
        marksPerCorrect: exam.mcqMarks,
        negativeMarksPerWrong: exam.negativeMarks,
        negativeDeductions: scoringResult.negativeDeductions,
        rawScore: scoringResult.rawScore,
        finalScore: scoringResult.finalScore,
      },
      cqStats: {
        hasCq: exam.cqQuestions.length > 0,
        isPending: isCqPending,
        totalMarks: exam.cqTotalMarks,
        awardedScore: submission.cqScore,
        questions: cqReview,
      },
      totalScore: submission.totalScore,
      reviewQuestions,
    });
  } catch (error: any) {
    console.error('Get result error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch result' }, { status: 500 });
  }
}
