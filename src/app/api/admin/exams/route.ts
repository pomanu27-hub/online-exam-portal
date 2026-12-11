import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeStorageRef } from '@/lib/storage';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const classroomId = searchParams.get('classroomId');

    const exams = await prisma.exam.findMany({
      where: {
        ...(user.role === 'TEACHER'
          ? {
              OR: [
                { teacherId: user.userId },
                { classroom: { teacherId: user.userId } },
              ],
            }
          : {}),
        ...(classroomId ? { classroomId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        classroom: {
          select: { id: true, name: true, subject: true, joinCode: true, teacherId: true },
        },
        teacher: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: {
            mcqQuestions: true,
            cqQuestions: true,
            submissions: true,
          },
        },
      },
    });

    return NextResponse.json({ exams });
  } catch (error: any) {
    console.error('List exams error:', error);
    return NextResponse.json({ error: error.message || 'Failed to list exams' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher or Admin access required' }, { status: 403 });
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

    if (!classroomId) {
      return NextResponse.json(
        { error: 'Please select a classroom for this examination' },
        { status: 400 }
      );
    }

    const classroom = await prisma.classroom.findUnique({
      where: { id: classroomId },
    });

    if (!classroom) {
      return NextResponse.json({ error: 'Selected classroom not found' }, { status: 404 });
    }

    if (user.role === 'TEACHER' && classroom.teacherId !== user.userId) {
      return NextResponse.json(
        { error: 'Forbidden: You can only create examinations in your own classrooms' },
        { status: 403 }
      );
    }

    const parsedDuration = parseInt(durationMinutes, 10);
    const parsedMcqMarks = parseFloat(mcqMarks);
    const parsedNegMarks = parseFloat(negativeMarks);
    const parsedCqTotal = parseFloat(cqTotalMarks);
    const parsedGlobalOpts = parseInt(optionsPerMcqGlobal, 10);

    const parsedStart = startTime ? new Date(startTime) : null;
    const parsedEnd = endTime ? new Date(endTime) : null;

    if (parsedStart && parsedEnd && parsedEnd <= parsedStart) {
      return NextResponse.json(
        { error: 'Availability end date/time must be after start date/time' },
        { status: 400 }
      );
    }

    const createdExam = await prisma.exam.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        classroomId: classroom.id,
        teacherId: classroom.teacherId,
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
        lockdownEnabled: lockdownEnabled === undefined ? true : Boolean(lockdownEnabled),
        maxViolations: Number.isFinite(parseInt(maxViolations, 10))
          ? Math.min(10, Math.max(1, parseInt(maxViolations, 10)))
          : 2,
        lockdownWarningMessage: lockdownWarningMessage ? String(lockdownWarningMessage).trim() : null,
        autoSubmitOnViolation:
          autoSubmitOnViolation === undefined ? true : Boolean(autoSubmitOnViolation),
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
      include: {
        classroom: { select: { id: true, name: true, subject: true } },
        mcqQuestions: true,
        cqQuestions: true,
      },
    });

    return NextResponse.json({ exam: createdExam });
  } catch (error: any) {
    console.error('Create exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create exam' }, { status: 500 });
  }
}
