import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const exams = await prisma.exam.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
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
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const {
      title,
      description,
      durationMinutes,
      mcqMarks,
      negativeMarks,
      cqTotalMarks,
      questionPaperUrl,
      questionPaperType,
      questionPaperName,
      status,
      optionsPerMcqGlobal,
      mcqQuestions,
      cqQuestions,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Exam title is required' }, { status: 400 });
    }

    const createdExam = await prisma.exam.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        durationMinutes: Math.max(1, parseInt(durationMinutes, 10) || 30),
        mcqMarks: Math.max(0.1, parseFloat(mcqMarks) || 1.0),
        negativeMarks: Math.max(0, parseFloat(negativeMarks) ?? 0.25),
        cqTotalMarks: Math.max(0, parseFloat(cqTotalMarks) || 0),
        questionPaperUrl: questionPaperUrl || null,
        questionPaperType: questionPaperType || null,
        questionPaperName: questionPaperName || null,
        status: status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
        optionsPerMcqGlobal: parseInt(optionsPerMcqGlobal, 10) || 4,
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
