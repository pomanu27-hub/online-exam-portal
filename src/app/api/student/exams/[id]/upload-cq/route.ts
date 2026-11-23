import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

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

    const submission = await prisma.submission.findUnique({
      where: {
        examId_studentId: {
          examId: id,
          studentId: user.userId,
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'No active submission found' }, { status: 404 });
    }

    if (submission.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Cannot upload files after submission' }, { status: 400 });
    }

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

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
    }

    const originalName = file.name;
    const ext = path.extname(originalName).toLowerCase();
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'cq');
    fs.mkdirSync(uploadDir, { recursive: true });

    const safeBase = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueFileName = `cq_${id}_${cqQuestionNumber}_${Date.now()}_${safeBase}${ext}`;
    const filePath = path.join(uploadDir, uniqueFileName);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    const publicUrl = `/uploads/cq/${uniqueFileName}`;

    // Determine broad file type for UI preview
    let fileType = 'other';
    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'].includes(ext)) {
      fileType = 'image';
    } else if (ext === '.pdf') {
      fileType = 'pdf';
    } else if (['.doc', '.docx'].includes(ext)) {
      fileType = 'word';
    }

    const cqFile = await prisma.cqSubmissionFile.create({
      data: {
        submissionId: submission.id,
        cqQuestionNumber,
        fileName: originalName,
        fileUrl: publicUrl,
        fileType,
        fileSize: file.size,
      },
    });

    return NextResponse.json({
      success: true,
      file: cqFile,
    });
  } catch (error: any) {
    console.error('CQ file upload error:', error);
    return NextResponse.json({ error: error.message || 'File upload failed' }, { status: 500 });
  }
}
