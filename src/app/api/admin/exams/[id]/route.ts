import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: {
        mcqQuestions: {
          orderBy: { questionNumber: 'asc' },
        },
        cqQuestions: {
          orderBy: { questionNumber: 'asc' },
        },
        _count: {
          select: { submissions: true },
        },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }

    return NextResponse.json({ exam });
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
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const { id } = await params;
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

    // First delete existing questions to replace with updated set
    await prisma.$transaction(async (tx) => {
      await tx.mcqQuestion.deleteMany({ where: { examId: id } });
      await tx.cqQuestion.deleteMany({ where: { examId: id } });

      await tx.exam.update({
        where: { id },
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
      });
    });

    const updatedExam = await prisma.exam.findUnique({
      where: { id },
      include: {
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

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    await prisma.exam.delete({ where: { id } });

    return NextResponse.json({ success: true, message: 'Exam deleted successfully' });
  } catch (error: any) {
    console.error('Delete exam error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete exam' }, { status: 500 });
  }
}
