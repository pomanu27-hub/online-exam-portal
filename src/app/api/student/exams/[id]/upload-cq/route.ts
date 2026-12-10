import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { authorizeStudentForClassroomExam } from '@/lib/classroomCode';
import { getExamTiming, finalizeSubmissionOnServer } from '@/lib/examSession';
import {
  MAX_UPLOAD_SIZE,
  SUBMISSIONS_BUCKET,
  createSignedReadUrl,
  createSignedUploadTarget,
  parseStorageRef,
  sanitizeFileName,
  uploadBufferToPrivateStorage,
} from '@/lib/storage';
import path from 'path';

function inferCqFileCategory(ext: string): string {
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'].includes(ext)) {
    return 'image';
  }
  if (ext === '.pdf') return 'pdf';
  if (['.doc', '.docx'].includes(ext)) return 'word';
  return 'other';
}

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

    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
      include: {
        exam: {
          select: { durationMinutes: true, endTime: true },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No active submission found' }, { status: 404 });
    }

    if (submission.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Cannot upload files after submission' }, { status: 400 });
    }

    const timing = getExamTiming(
      submission.startedAt,
      submission.exam.durationMinutes,
      Date.now(),
      submission.exam.endTime
    );
    if (timing.isHardExpired) {
      await finalizeSubmissionOnServer(submission.id);
      return NextResponse.json({ error: 'Exam time has expired' }, { status: 403 });
    }

    const contentType = req.headers.get('content-type') || '';

    // Mode A: Direct-to-Supabase Signed Upload (supports up to 20 MB on Vercel Free Tier)
    if (contentType.includes('application/json')) {
      const body = await req.json();
      const action = body.action;
      const cqQuestionNumber = parseInt(String(body.cqQuestionNumber || ''), 10);

      if (isNaN(cqQuestionNumber) || cqQuestionNumber < 1) {
        return NextResponse.json({ error: 'Invalid creative question number' }, { status: 400 });
      }

      if (action === 'sign') {
        const originalName = String(body.fileName || '');
        const fileSize = Number(body.fileSize || 0);

        if (!originalName) {
          return NextResponse.json({ error: 'File name is required' }, { status: 400 });
        }
        if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_SIZE) {
          return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
        }

        const { base, ext } = sanitizeFileName(originalName);
        const objectKey = `cq/${id}/${submission.id}/${cqQuestionNumber}_${Date.now()}_${base}${ext}`;
        const signed = await createSignedUploadTarget({
          bucket: SUBMISSIONS_BUCKET,
          objectKey,
        });

        return NextResponse.json(signed);
      }

      if (action === 'confirm') {
        const storageRef = String(body.storageRef || '');
        const originalName = String(body.fileName || 'answer');
        const fileSize = Number(body.fileSize || 0);
        const parsed = parseStorageRef(storageRef);

        if (
          !parsed ||
          parsed.bucket !== SUBMISSIONS_BUCKET ||
          !parsed.key.startsWith(`cq/${id}/${submission.id}/`)
        ) {
          return NextResponse.json({ error: 'Invalid CQ file storage reference' }, { status: 400 });
        }
        if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_SIZE) {
          return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
        }

        const ext = path.extname(originalName).toLowerCase();
        const cqFile = await prisma.cqSubmissionFile.create({
          data: {
            submissionId: submission.id,
            cqQuestionNumber,
            fileName: originalName,
            fileUrl: storageRef,
            fileType: inferCqFileCategory(ext),
            fileSize,
          },
        });

        const signedReadUrl = await createSignedReadUrl(storageRef, 900);
        return NextResponse.json({
          success: true,
          file: {
            ...cqFile,
            fileUrl: signedReadUrl || cqFile.fileUrl,
          },
        });
      }

      return NextResponse.json({ error: 'Invalid upload action' }, { status: 400 });
    }

    // Mode B: Multipart FormData upload
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const cqQuestionNumberStr = formData.get('cqQuestionNumber') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (!cqQuestionNumberStr) {
      return NextResponse.json({ error: 'Creative question number is required' }, { status: 400 });
    }

    const cqQuestionNumber = parseInt(cqQuestionNumberStr, 10);
    if (isNaN(cqQuestionNumber) || cqQuestionNumber < 1) {
      return NextResponse.json({ error: 'Invalid creative question number' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
    }

    const originalName = file.name;
    const { base, ext } = sanitizeFileName(originalName);
    const objectKey = `cq/${id}/${submission.id}/${cqQuestionNumber}_${Date.now()}_${base}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const storageRef = await uploadBufferToPrivateStorage({
      bucket: SUBMISSIONS_BUCKET,
      objectKey,
      buffer,
      contentType: file.type || 'application/octet-stream',
    });

    const cqFile = await prisma.cqSubmissionFile.create({
      data: {
        submissionId: submission.id,
        cqQuestionNumber,
        fileName: originalName,
        fileUrl: storageRef,
        fileType: inferCqFileCategory(ext),
        fileSize: file.size,
      },
    });

    const signedReadUrl = await createSignedReadUrl(storageRef, 900);

    return NextResponse.json({
      success: true,
      file: {
        ...cqFile,
        fileUrl: signedReadUrl || cqFile.fileUrl,
      },
    });
  } catch (error: any) {
    console.error('CQ file upload error:', error);
    return NextResponse.json({ error: error.message || 'File upload failed' }, { status: 500 });
  }
}
