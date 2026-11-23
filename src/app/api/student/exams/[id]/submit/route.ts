import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calculateMcqScore } from '@/lib/scoring';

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
      include: {
        exam: {
          include: {
            mcqQuestions: {
              orderBy: { questionNumber: 'asc' },
            },
            cqQuestions: true,
          },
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

    const exam = submission.exam;

    // Use passed answers or fallback to previously autosaved answers
    let finalAnswers = answers;
    if (Object.keys(finalAnswers).length === 0 && submission.answersJson) {
      try {
        finalAnswers = JSON.parse(submission.answersJson);
      } catch {}
    }

    // Convert keys to numbers
    const formattedAnswers: Record<number, string> = {};
    for (const [k, v] of Object.entries(finalAnswers)) {
      if (typeof v === 'string') {
        formattedAnswers[parseInt(k, 10)] = v;
      }
    }

    // Calculate MCQ Score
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
    const totalScore = scoringResult.finalScore;

    const updatedSubmission = await prisma.submission.update({
      where: { id: submission.id },
      data: {
        answersJson: JSON.stringify(formattedAnswers),
        submittedAt: new Date(),
        status: newStatus,
        mcqScore: scoringResult.finalScore,
        mcqCorrect: scoringResult.correctCount,
        mcqWrong: scoringResult.wrongCount,
        mcqSkipped: scoringResult.skippedCount,
        cqScore: hasCq ? null : 0,
        totalScore,
      },
    });

    return NextResponse.json({
      success: true,
      submission: updatedSubmission,
      scoring: scoringResult,
      hasCq,
    });
  } catch (error: any) {
    console.error('Submit exam error:', error);
    return NextResponse.json({ error: error.message || 'Submission failed' }, { status: 500 });
  }
}
