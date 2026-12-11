import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createSignedReadUrl } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        student: {
          select: { id: true, name: true, username: true, email: true },
        },
        exam: {
          include: {
            classroom: { select: { id: true, name: true, teacherId: true } },
            mcqQuestions: { orderBy: { questionNumber: 'asc' } },
            cqQuestions: { orderBy: { questionNumber: 'asc' } },
          },
        },
        cqFiles: {
          orderBy: { uploadedAt: 'asc' },
        },
        cqEvaluations: true,
        violations: {
          orderBy: { violationNumber: 'asc' },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    if (
      user.role !== 'ADMIN' &&
      submission.exam.teacherId !== user.userId &&
      submission.exam.classroom?.teacherId !== user.userId
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const signedPaperUrl = submission.exam.questionPaperUrl
      ? await createSignedReadUrl(submission.exam.questionPaperUrl, 900)
      : null;

    const signedCqFiles = await Promise.all(
      submission.cqFiles.map(async (f) => ({
        ...f,
        fileUrl: (await createSignedReadUrl(f.fileUrl, 900)) || f.fileUrl,
      }))
    );

    return NextResponse.json({
      submission: {
        ...submission,
        exam: {
          ...submission.exam,
          questionPaperUrl: signedPaperUrl || submission.exam.questionPaperUrl,
        },
        cqFiles: signedCqFiles,
      },
    });
  } catch (error: any) {
    console.error('Get submission error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch submission' }, { status: 500 });
  }
}
