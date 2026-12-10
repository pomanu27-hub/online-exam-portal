import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { authorizeStudentForClassroomExam } from '@/lib/classroomCode';
import { finalizeSubmissionOnServer, getExamTiming } from '@/lib/examSession';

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
    const auth = await authorizeStudentForClassroomExam(user.userId, id);

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { exam, submission: existingSubmission } = auth;

    if (existingSubmission) {
      if (existingSubmission.status === 'SUBMITTED' || existingSubmission.status === 'GRADED') {
        return NextResponse.json(
          { error: 'You have already taken and submitted this exam.' },
          { status: 400 }
        );
      }

      const timing = getExamTiming(
        existingSubmission.startedAt,
        exam.durationMinutes,
        Date.now(),
        exam.endTime
      );
      if (timing.isHardExpired) {
        await finalizeSubmissionOnServer(existingSubmission.id);
        return NextResponse.json(
          { error: 'Exam time has expired and your attempt has been finalized.' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        submission: existingSubmission,
        remainingSeconds: timing.remainingSeconds,
      });
    }

    let submission;
    try {
      submission = await prisma.submission.create({
        data: {
          examId: id,
          studentId: user.userId,
          startedAt: new Date(),
          status: 'IN_PROGRESS',
          answersJson: JSON.stringify({}),
          markedForReviewJson: JSON.stringify([]),
        },
      });
    } catch (createErr: any) {
      if (createErr?.code === 'P2002') {
        const raced = await prisma.submission.findUnique({
          where: {
            examId_studentId: {
              examId: id,
              studentId: user.userId,
            },
          },
        });
        if (raced) {
          if (raced.status === 'SUBMITTED' || raced.status === 'GRADED') {
            return NextResponse.json(
              { error: 'You have already taken and submitted this exam.' },
              { status: 400 }
            );
          }
          const timing = getExamTiming(
            raced.startedAt,
            exam.durationMinutes,
            Date.now(),
            exam.endTime
          );
          return NextResponse.json({
            submission: raced,
            remainingSeconds: timing.remainingSeconds,
          });
        }
      }
      throw createErr;
    }

    const timing = getExamTiming(
      submission.startedAt,
      exam.durationMinutes,
      Date.now(),
      exam.endTime
    );

    return NextResponse.json({
      submission,
      remainingSeconds: timing.remainingSeconds,
    });
  } catch (error: any) {
    console.error('Start exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to start exam' }, { status: 500 });
  }
}
