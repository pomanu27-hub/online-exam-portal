import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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

    const exam = await prisma.exam.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        durationMinutes: true,
        mcqMarks: true,
        negativeMarks: true,
        cqTotalMarks: true,
        questionPaperUrl: true,
        questionPaperType: true,
        questionPaperName: true,
        status: true,
        optionsPerMcqGlobal: true,
        // Crucial: Only return questionNumber and numOptions to student during exam!
        // Do NOT expose correctOption or explanation!
        mcqQuestions: {
          select: {
            questionNumber: true,
            numOptions: true,
          },
          orderBy: { questionNumber: 'asc' },
        },
        cqQuestions: {
          select: {
            questionNumber: true,
            title: true,
            marks: true,
          },
          orderBy: { questionNumber: 'asc' },
        },
      },
    });

    if (!exam || exam.status !== 'PUBLISHED') {
      return NextResponse.json({ error: 'Exam not found or not published' }, { status: 404 });
    }

    // Check student's submission status
    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
      include: {
        cqFiles: {
          select: {
            id: true,
            cqQuestionNumber: true,
            fileName: true,
            fileUrl: true,
            fileType: true,
            fileSize: true,
            uploadedAt: true,
          },
          orderBy: { uploadedAt: 'asc' },
        },
      },
    });

    let remainingSeconds = null;
    if (submission && submission.status === 'IN_PROGRESS') {
      const startedTime = new Date(submission.startedAt).getTime();
      const totalAllowedMs = exam.durationMinutes * 60 * 1000;
      const elapsedMs = Date.now() - startedTime;
      remainingSeconds = Math.max(0, Math.floor((totalAllowedMs - elapsedMs) / 1000));
    }

    return NextResponse.json({
      exam,
      submission: submission
        ? {
            id: submission.id,
            status: submission.status,
            startedAt: submission.startedAt,
            submittedAt: submission.submittedAt,
            mcqScore: submission.mcqScore,
            cqScore: submission.cqScore,
            totalScore: submission.totalScore,
            answers: submission.answersJson ? JSON.parse(submission.answersJson) : {},
            markedForReview: submission.markedForReviewJson
              ? JSON.parse(submission.markedForReviewJson)
              : [],
            cqFiles: submission.cqFiles,
            remainingSeconds,
          }
        : null,
    });
  } catch (error: any) {
    console.error('Get student exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch exam' }, { status: 500 });
  }
}
