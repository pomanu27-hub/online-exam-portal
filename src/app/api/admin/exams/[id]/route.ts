import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  createSignedReadUrl,
  deleteFromPrivateStorage,
  normalizeStorageRef,
} from '@/lib/storage';

async function checkExamOwnership(user: { userId: string; role: string }, examId: string) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      classroom: { select: { id: true, name: true, subject: true, teacherId: true } },
      mcqQuestions: { orderBy: { questionNumber: 'asc' } },
      cqQuestions: { orderBy: { questionNumber: 'asc' } },
      _count: { select: { submissions: true } },
    },
  });

  if (!exam) return { error: 'Exam not found', status: 404 as const };

  const isOwner =
    user.role === 'ADMIN' ||
    exam.teacherId === user.userId ||
    exam.classroom?.teacherId === user.userId;

  if (!isOwner) {
    return { error: 'Forbidden: You do not own this examination.', status: 403 as const };
  }

  return { exam };
}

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
    const check = await checkExamOwnership(user, id);
    if ('error' in check) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const signedPaperUrl = check.exam.questionPaperUrl
      ? await createSignedReadUrl(check.exam.questionPaperUrl, 900)
      : null;

    return NextResponse.json({
      exam: {
        ...check.exam,
        questionPaperUrl: signedPaperUrl || check.exam.questionPaperUrl,
      },
    });
  } catch (error: any) {
    console.error('Get exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch exam' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const check = await checkExamOwnership(user, id);
    if ('error' in check) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const body = await req.json();
    const {
      title,
      description,
      classroomId,
      startTime,
      endTime,
      durationMinutes,
      mcqMarks,
      negativeMarks,
      cqTotalMarks,
      questionPaperUrl,
      questionPaperType,
      questionPaperName,
      status,
      optionsPerMcqGlobal,
      lockdownEnabled,
      maxViolations,
      lockdownWarningMessage,
      autoSubmitOnViolation,
      mcqQuestions,
      cqQuestions,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Exam title is required' }, { status: 400 });
    }

    let targetClassroomId = check.exam.classroomId;
    let targetTeacherId = check.exam.teacherId;

    if (classroomId) {
      const cls = await prisma.classroom.findUnique({ where: { id: classroomId } });
      if (!cls) {
        return NextResponse.json({ error: 'Selected classroom not found' }, { status: 404 });
      }
      if (user.role === 'TEACHER' && cls.teacherId !== user.userId) {
        return NextResponse.json(
          { error: 'Forbidden: You cannot move an exam to another teacher\'s classroom' },
          { status: 403 }
        );
      }
      targetClassroomId = cls.id;
      targetTeacherId = cls.teacherId;
    }

    const parsedDuration = parseInt(durationMinutes, 10);
    const parsedMcqMarks = parseFloat(mcqMarks);
    const parsedNegMarks = parseFloat(negativeMarks);
    const parsedCqTotal = parseFloat(cqTotalMarks);
    const parsedGlobalOpts = parseInt(optionsPerMcqGlobal, 10);

    const parsedStart =
      startTime === null ? null : startTime ? new Date(startTime) : check.exam.startTime;
    const parsedEnd =
      endTime === null ? null : endTime ? new Date(endTime) : check.exam.endTime;

    if (parsedStart && parsedEnd && parsedEnd <= parsedStart) {
      return NextResponse.json(
        { error: 'Availability end date/time must be after start date/time' },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.mcqQuestion.deleteMany({ where: { examId: id } });
      await tx.cqQuestion.deleteMany({ where: { examId: id } });

      await tx.exam.update({
        where: { id },
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          classroomId: targetClassroomId,
          teacherId: targetTeacherId,
          startTime: parsedStart,
          endTime: parsedEnd,
          durationMinutes: Number.isFinite(parsedDuration) ? Math.max(1, parsedDuration) : 30,
          mcqMarks: Number.isFinite(parsedMcqMarks) ? Math.max(0.1, parsedMcqMarks) : 1.0,
          negativeMarks: Number.isFinite(parsedNegMarks) ? Math.max(0, parsedNegMarks) : 0.25,
          cqTotalMarks: Number.isFinite(parsedCqTotal) ? Math.max(0, parsedCqTotal) : 0,
          questionPaperUrl: normalizeStorageRef(questionPaperUrl),
          questionPaperType: questionPaperType || null,
          questionPaperName: questionPaperName || null,
          status: status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
          optionsPerMcqGlobal: Number.isFinite(parsedGlobalOpts)
            ? Math.min(6, Math.max(2, parsedGlobalOpts))
            : 4,
          ...(lockdownEnabled !== undefined
            ? { lockdownEnabled: Boolean(lockdownEnabled) }
            : {}),
          ...(maxViolations !== undefined && Number.isFinite(parseInt(maxViolations, 10))
            ? { maxViolations: Math.min(10, Math.max(1, parseInt(maxViolations, 10))) }
            : {}),
          ...(lockdownWarningMessage !== undefined
            ? {
                lockdownWarningMessage: lockdownWarningMessage
                  ? String(lockdownWarningMessage).trim()
                  : null,
              }
            : {}),
          ...(autoSubmitOnViolation !== undefined
            ? { autoSubmitOnViolation: Boolean(autoSubmitOnViolation) }
            : {}),
          mcqQuestions: {
            create: (mcqQuestions || []).map((q: any, idx: number) => ({
              questionNumber: q.questionNumber || idx + 1,
              numOptions: parseInt(q.numOptions, 10) || 4,
              correctOption: (q.correctOption || 'A').toUpperCase(),
              explanation: q.explanation?.trim() || null,
            })),
          },
          cqQuestions: {
            create: (cqQuestions || []).map((q: any, idx: number) => ({
              questionNumber: q.questionNumber || idx + 1,
              title: q.title?.trim() || `Creative Question ${idx + 1}`,
              marks: Math.max(0, parseFloat(q.marks) || 10.0),
            })),
          },
        },
      });
    });

    const updatedExam = await prisma.exam.findUnique({
      where: { id },
      include: {
        classroom: { select: { id: true, name: true, subject: true } },
        mcqQuestions: { orderBy: { questionNumber: 'asc' } },
        cqQuestions: { orderBy: { questionNumber: 'asc' } },
      },
    });

    return NextResponse.json({ exam: updatedExam });
  } catch (error: any) {
    console.error('Update exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update exam' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const check = await checkExamOwnership(user, id);
    if ('error' in check) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const body = await req.json();
    const updated = await prisma.exam.update({
      where: { id },
      data: {
        ...(body.status !== undefined
          ? { status: body.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT' }
          : {}),
        ...(body.startTime !== undefined
          ? { startTime: body.startTime ? new Date(body.startTime) : null }
          : {}),
        ...(body.endTime !== undefined
          ? { endTime: body.endTime ? new Date(body.endTime) : null }
          : {}),
      },
    });

    return NextResponse.json({ exam: updated });
  } catch (error: any) {
    console.error('Patch exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update exam' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const check = await checkExamOwnership(user, id);
    if ('error' in check) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const filesToCleanup = await prisma.cqSubmissionFile.findMany({
      where: { submission: { examId: id } },
      select: { fileUrl: true },
    });

    await prisma.exam.delete({ where: { id } });

    if (check.exam.questionPaperUrl) {
      await deleteFromPrivateStorage(check.exam.questionPaperUrl);
    }
    for (const f of filesToCleanup) {
      await deleteFromPrivateStorage(f.fileUrl);
    }

    return NextResponse.json({ success: true, message: 'Exam deleted successfully' });
  } catch (error: any) {
    console.error('Delete exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete exam' }, { status: 500 });
  }
}
