import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createSignedReadUrl } from '@/lib/storage';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const memberships = await prisma.classroomMember.findMany({
      where: { studentId: user.userId },
      include: {
        classroom: {
          include: {
            teacher: { select: { id: true, name: true, institution: true } },
            exams: {
              where: { status: 'PUBLISHED' },
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                title: true,
                description: true,
                durationMinutes: true,
                mcqMarks: true,
                negativeMarks: true,
                cqTotalMarks: true,
                startTime: true,
                endTime: true,
                createdAt: true,
                _count: { select: { mcqQuestions: true, cqQuestions: true } },
                submissions: {
                  where: { studentId: user.userId },
                  select: {
                    id: true,
                    status: true,
                    startedAt: true,
                    submittedAt: true,
                    mcqScore: true,
                    cqScore: true,
                    totalScore: true,
                  },
                },
              },
            },
            _count: {
              select: {
                members: { where: { status: 'APPROVED' } },
              },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    const now = Date.now();
    const classrooms: any[] = [];
    const pendingClassrooms: any[] = [];
    const availableExams: any[] = [];
    const upcomingExams: any[] = [];

    for (const m of memberships) {
      const cls = m.classroom;
      if (m.status === 'PENDING') {
        pendingClassrooms.push({
          id: cls.id,
          name: cls.name,
          subject: cls.subject,
          teacherName: cls.teacher.name,
          requestedAt: m.joinedAt,
        });
        continue;
      }
      if (m.status !== 'APPROVED') continue;

      let upcomingCount = 0;

      for (const ex of cls.exams) {
        const sub = ex.submissions[0] || null;
        const isCompleted = sub && sub.status !== 'IN_PROGRESS';
        const isInProgress = sub && sub.status === 'IN_PROGRESS';

        const startMs = ex.startTime ? new Date(ex.startTime).getTime() : null;
        const endMs = ex.endTime ? new Date(ex.endTime).getTime() : null;

        const isUpcoming = Boolean(startMs && now < startMs);
        const isExpired = Boolean(endMs && now > endMs);

        if (isUpcoming) upcomingCount++;

        if (cls.status !== 'ACTIVE' && !isInProgress) continue;
        if (isCompleted) continue;

        const examCard = {
          id: ex.id,
          classroomId: cls.id,
          classroomName: cls.name,
          subject: cls.subject,
          teacherName: cls.teacher.name,
          title: ex.title,
          description: ex.description,
          durationMinutes: ex.durationMinutes,
          mcqMarks: ex.mcqMarks,
          negativeMarks: ex.negativeMarks,
          cqTotalMarks: ex.cqTotalMarks,
          totalMcq: ex._count.mcqQuestions,
          totalCq: ex._count.cqQuestions,
          startTime: ex.startTime,
          endTime: ex.endTime,
          submission: sub,
        };

        if (isInProgress || (!isUpcoming && !isExpired)) {
          availableExams.push(examCard);
        } else if (isUpcoming) {
          upcomingExams.push(examCard);
        }
      }

      classrooms.push({
        id: cls.id,
        name: cls.name,
        subject: cls.subject,
        description: cls.description,
        grade: cls.grade,
        institution: cls.institution,
        imageUrl: cls.imageUrl ? await createSignedReadUrl(cls.imageUrl, 3600) : null,
        status: cls.status,
        teacherName: cls.teacher.name,
        memberCount: cls._count.members,
        examCount: cls.exams.length,
        upcomingCount,
        joinedAt: m.joinedAt,
      });
    }

    const completedSubmissions = await prisma.submission.findMany({
      where: {
        studentId: user.userId,
        status: { in: ['SUBMITTED', 'GRADED'] },
      },
      orderBy: { submittedAt: 'desc' },
      include: {
        exam: {
          select: {
            id: true,
            title: true,
            durationMinutes: true,
            cqTotalMarks: true,
            classroom: {
              select: { id: true, name: true, subject: true },
            },
            _count: { select: { mcqQuestions: true, cqQuestions: true } },
          },
        },
      },
    });

    const completedExams = completedSubmissions.map((s) => ({
      submissionId: s.id,
      examId: s.examId,
      title: s.exam.title,
      classroomId: s.exam.classroom?.id || null,
      classroomName: s.exam.classroom?.name || 'General',
      subject: s.exam.classroom?.subject || null,
      durationMinutes: s.exam.durationMinutes,
      totalMcq: s.exam._count.mcqQuestions,
      totalCq: s.exam._count.cqQuestions,
      cqTotalMarks: s.exam.cqTotalMarks,
      status: s.status,
      mcqScore: s.mcqScore,
      cqScore: s.cqScore,
      totalScore: s.totalScore,
      submittedAt: s.submittedAt,
    }));

    return NextResponse.json({
      classrooms,
      pendingClassrooms,
      availableExams,
      upcomingExams,
      completedExams,
    });
  } catch (error: any) {
    console.error('Student dashboard error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load dashboard' }, { status: 500 });
  }
}
