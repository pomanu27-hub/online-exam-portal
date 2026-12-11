import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { authorizeStudentForClassroomExam } from '@/lib/classroomCode';
import { finalizeSubmissionOnServer, getExamTiming } from '@/lib/examSession';
import { createSignedReadUrl } from '@/lib/storage';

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

    const auth = await authorizeStudentForClassroomExam(user.userId, id, {
      allowCompletedForResult: true,
    });

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const exam = await prisma.exam.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        classroomId: true,
        startTime: true,
        endTime: true,
        durationMinutes: true,
        mcqMarks: true,
        negativeMarks: true,
        cqTotalMarks: true,
        questionPaperUrl: true,
        questionPaperType: true,
        questionPaperName: true,
        status: true,
        optionsPerMcqGlobal: true,
        lockdownEnabled: true,
        maxViolations: true,
        lockdownWarningMessage: true,
        autoSubmitOnViolation: true,
        classroom: {
          select: { id: true, name: true, subject: true },
        },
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

    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }

    let submission = auth.submission
      ? await prisma.submission.findUnique({
          where: { id: auth.submission.id },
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
            violations: {
              select: {
                id: true,
                violationNumber: true,
                violationType: true,
                occurredAt: true,
              },
              orderBy: { violationNumber: 'asc' },
            },
          },
        })
      : null;

    let remainingSeconds: number | null = null;
    if (submission && submission.status === 'IN_PROGRESS') {
      const timing = getExamTiming(
        submission.startedAt,
        exam.durationMinutes,
        Date.now(),
        exam.endTime
      );
      remainingSeconds = timing.remainingSeconds;

      if (timing.isHardExpired) {
        const finalized = await finalizeSubmissionOnServer(submission.id);
        submission = {
          ...submission,
          status: finalized.submission.status,
          submittedAt: finalized.submission.submittedAt,
          mcqScore: finalized.submission.mcqScore,
          cqScore: finalized.submission.cqScore,
          totalScore: finalized.submission.totalScore,
        };
        remainingSeconds = 0;
      }
    }

    const paperTtl = Math.max(900, exam.durationMinutes * 60 + 600);
    const signedPaperUrl = exam.questionPaperUrl
      ? await createSignedReadUrl(exam.questionPaperUrl, paperTtl)
      : null;

    const signedCqFiles = submission
      ? await Promise.all(
          submission.cqFiles.map(async (f) => ({
            ...f,
            fileUrl: (await createSignedReadUrl(f.fileUrl, 900)) || f.fileUrl,
          }))
        )
      : [];

    return NextResponse.json({
      exam: {
        ...exam,
        questionPaperUrl: signedPaperUrl || exam.questionPaperUrl,
      },
      submission: submission
        ? {
            id: submission.id,
            status: submission.status,
            startedAt: submission.startedAt,
            submittedAt: submission.submittedAt,
            mcqScore: submission.mcqScore,
            cqScore: submission.cqScore,
            totalScore: submission.totalScore,
            violationCount: submission.violationCount,
            submissionReason: submission.submissionReason,
            terminatedAt: submission.terminatedAt,
            violations: (submission as any).violations || [],
            answers: submission.answersJson ? JSON.parse(submission.answersJson) : {},
            markedForReview: submission.markedForReviewJson
              ? JSON.parse(submission.markedForReviewJson)
              : [],
            cqFiles: signedCqFiles,
            remainingSeconds,
          }
        : null,
    });
  } catch (error: any) {
    console.error('Get student exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch exam' }, { status: 500 });
  }
}
