import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: { classroom: { select: { teacherId: true } } },
    });

    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }

    if (
      user.role !== 'ADMIN' &&
      exam.teacherId !== user.userId &&
      exam.classroom?.teacherId !== user.userId
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const submissions = await prisma.submission.findMany({
      where: { examId: id },
      include: {
        student: {
          select: {
            name: true,
            username: true,
          },
        },
      },
      orderBy: { totalScore: 'desc' },
    });

    // Generate CSV
    const headers = [
      'Student Name',
      'Username',
      'Status',
      'MCQ Score',
      'CQ Score',
      'Total Score',
      'MCQ Correct',
      'MCQ Wrong',
      'MCQ Skipped',
      'Violations',
      'Submission Reason',
      'Started At',
      'Submitted At',
    ];

    const escapeCsv = (str: any) => {
      if (str === null || str === undefined) return '""';
      const s = String(str).replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows = submissions.map((s) => [
      escapeCsv(s.student.name),
      escapeCsv(s.student.username),
      escapeCsv(s.status),
      s.mcqScore !== null ? s.mcqScore.toFixed(2) : 'N/A',
      s.cqScore !== null ? s.cqScore.toFixed(2) : 'Pending',
      s.totalScore !== null ? s.totalScore.toFixed(2) : 'N/A',
      s.mcqCorrect ?? 0,
      s.mcqWrong ?? 0,
      s.mcqSkipped ?? 0,
      s.violationCount ?? 0,
      escapeCsv(s.submissionReason || 'MANUAL_SUBMIT'),
      escapeCsv(s.startedAt.toISOString()),
      s.submittedAt ? escapeCsv(s.submittedAt.toISOString()) : 'N/A',
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    const filename = `submissions_${exam.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    console.error('Export submissions error:', error);
    return NextResponse.json({ error: error.message || 'Export failed' }, { status: 500 });
  }
}
