import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { authorizeStudentForClassroomExam } from '@/lib/classroomCode';
import { downloadBufferFromPrivateStorage, parseStorageRef } from '@/lib/storage';
import mammoth from 'mammoth';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const examId = searchParams.get('examId');
    const submissionId = searchParams.get('submissionId');
    const fileId = searchParams.get('fileId');
    const rawUrl = searchParams.get('url');

    let storageRef: string | null = null;

    if (examId) {
      const exam = await prisma.exam.findUnique({
        where: { id: examId },
        include: { classroom: { select: { teacherId: true } } },
      });
      if (!exam || !exam.questionPaperUrl) {
        return NextResponse.json({ error: 'Question paper not found' }, { status: 404 });
      }

      if (user.role === 'STUDENT') {
        const auth = await authorizeStudentForClassroomExam(user.userId, examId, {
          allowCompletedForResult: true,
        });
        if (!auth.ok) {
          return NextResponse.json({ error: auth.error }, { status: auth.status });
        }
      } else if (
        user.role === 'TEACHER' &&
        exam.teacherId !== user.userId &&
        exam.classroom?.teacherId !== user.userId
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      storageRef = exam.questionPaperUrl;
    } else if (submissionId && fileId) {
      const fileRecord = await prisma.cqSubmissionFile.findUnique({
        where: { id: fileId },
        include: {
          submission: {
            include: {
              exam: { include: { classroom: { select: { teacherId: true } } } },
            },
          },
        },
      });
      if (!fileRecord || fileRecord.submissionId !== submissionId) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      const sub = fileRecord.submission;
      const isStudentOwner = user.role === 'STUDENT' && sub.studentId === user.userId;
      const isTeacherOwner =
        user.role === 'TEACHER' &&
        (sub.exam.teacherId === user.userId || sub.exam.classroom?.teacherId === user.userId);
      const isAdmin = user.role === 'ADMIN';

      if (!isStudentOwner && !isTeacherOwner && !isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      storageRef = fileRecord.fileUrl;
    } else if (rawUrl) {
      if (rawUrl.includes('..') || rawUrl.includes('\\')) {
        return NextResponse.json({ error: 'Forbidden file path' }, { status: 403 });
      }
      const parsed = parseStorageRef(rawUrl);
      if (!parsed) {
        return NextResponse.json({ error: 'Forbidden file path' }, { status: 403 });
      }
      if (user.role === 'STUDENT') {
        return NextResponse.json({ error: 'Forbidden: Specify examId or fileId' }, { status: 403 });
      }
      storageRef = rawUrl;
    } else {
      return NextResponse.json(
        { error: 'examId or (submissionId & fileId) parameter is required' },
        { status: 400 }
      );
    }

    if (!storageRef || !parseStorageRef(storageRef)) {
      return NextResponse.json({ error: 'File not found in private storage' }, { status: 404 });
    }

    const buffer = await downloadBufferFromPrivateStorage(storageRef);
    if (!buffer) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const result = await mammoth.convertToHtml({ buffer });

    return NextResponse.json({
      html: result.value,
      messages: result.messages,
    });
  } catch (error: any) {
    console.error('Docx preview error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to convert document' },
      { status: 500 }
    );
  }
}
