import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { evaluations } = body as {
      evaluations: Array<{
        cqQuestionNumber: number;
        marksAwarded: number;
        maxMarks?: number;
        feedback?: string;
      }>;
    };

    if (!Array.isArray(evaluations)) {
      return NextResponse.json({ error: 'Evaluations must be an array' }, { status: 400 });
    }

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        exam: {
          include: {
            classroom: { select: { teacherId: true } },
            cqQuestions: true,
          },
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

    let totalCqScore = 0;

    await prisma.$transaction(async (tx) => {
      for (const ev of evaluations) {
        const qNum = ev.cqQuestionNumber;
        const matchingCq = submission.exam.cqQuestions.find((q) => q.questionNumber === qNum);
        const maxMarks = matchingCq?.marks ?? (ev.maxMarks || 10.0);
        // Ensure marks awarded doesn't exceed max marks or fall below 0
        const marksAwarded = Math.max(0, Math.min(maxMarks, Number(ev.marksAwarded) || 0));
        totalCqScore += marksAwarded;

        await tx.cqEvaluation.upsert({
          where: {
            submissionId_cqQuestionNumber: {
              submissionId: id,
              cqQuestionNumber: qNum,
            },
          },
          update: {
            marksAwarded,
            maxMarks,
            feedback: ev.feedback?.trim() || null,
            evaluatedAt: new Date(),
          },
          create: {
            submissionId: id,
            cqQuestionNumber: qNum,
            marksAwarded,
            maxMarks,
            feedback: ev.feedback?.trim() || null,
          },
        });
      }

      const mcqScore = submission.mcqScore ?? 0;
      const finalTotalScore = Number((mcqScore + totalCqScore).toFixed(2));

      await tx.submission.update({
        where: { id },
        data: {
          cqScore: Number(totalCqScore.toFixed(2)),
          totalScore: finalTotalScore,
          status: 'GRADED',
        },
      });
    });

    const updatedSubmission = await prisma.submission.findUnique({
      where: { id },
      include: {
        cqEvaluations: true,
      },
    });

    return NextResponse.json({
      success: true,
      submission: updatedSubmission,
    });
  } catch (error: any) {
    console.error('Grade CQ error:', error);
    return NextResponse.json({ error: error.message || 'Failed to grade CQ' }, { status: 500 });
  }
}
