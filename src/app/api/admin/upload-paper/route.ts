import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import {
  MAX_UPLOAD_SIZE,
  PAPERS_BUCKET,
  createSignedReadUrl,
  createSignedUploadTarget,
  deleteFromPrivateStorage,
  downloadBufferFromPrivateStorage,
  parseStorageRef,
  sanitizeFileName,
  uploadBufferToPrivateStorage,
  validateMagicBytes,
} from '@/lib/storage';
import path from 'path';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
      return NextResponse.json(
        { error: 'Unauthorized: Teacher or Admin access required' },
        { status: 403 }
      );
    }

    const contentType = req.headers.get('content-type') || '';

    // Mode A: Direct-to-Supabase Signed Upload (supports up to 20 MB on Vercel Serverless)
    if (contentType.includes('application/json')) {
      const body = await req.json();
      const action = body.action;

      if (action === 'sign') {
        const originalName = String(body.fileName || '');
        const fileSize = Number(body.fileSize || 0);
        const ext = path.extname(originalName).toLowerCase();

        if (!originalName) {
          return NextResponse.json({ error: 'File name is required' }, { status: 400 });
        }
        if (ext !== '.pdf' && ext !== '.docx') {
          return NextResponse.json(
            { error: 'Only PDF (.pdf) and Word (.docx) files are supported for question papers' },
            { status: 400 }
          );
        }
        if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_SIZE) {
          return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
        }

        const { base } = sanitizeFileName(originalName, ext);
        const objectKey = `papers/${user.userId}_${Date.now()}_${base}${ext}`;
        const signed = await createSignedUploadTarget({
          bucket: PAPERS_BUCKET,
          objectKey,
        });

        return NextResponse.json({
          ...signed,
          type: ext === '.docx' ? 'docx' : 'pdf',
          originalName,
        });
      }

      if (action === 'confirm') {
        const storageRef = String(body.storageRef || '');
        const originalName = String(body.originalName || 'question-paper');
        const ext = path.extname(originalName).toLowerCase();
        const parsed = parseStorageRef(storageRef);

        if (!parsed || parsed.bucket !== PAPERS_BUCKET || !parsed.key.startsWith(`papers/${user.userId}_`)) {
          return NextResponse.json({ error: 'Invalid question paper reference' }, { status: 400 });
        }
        if (ext !== '.pdf' && ext !== '.docx') {
          await deleteFromPrivateStorage(storageRef);
          return NextResponse.json({ error: 'Unsupported question paper type' }, { status: 400 });
        }

        const buffer = await downloadBufferFromPrivateStorage(storageRef);
        if (!buffer) {
          return NextResponse.json({ error: 'Uploaded question paper not found' }, { status: 404 });
        }
        if (buffer.length > MAX_UPLOAD_SIZE) {
          await deleteFromPrivateStorage(storageRef);
          return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
        }

        const magicCheck = validateMagicBytes(buffer, ext);
        if (!magicCheck.valid) {
          await deleteFromPrivateStorage(storageRef);
          return NextResponse.json({ error: magicCheck.error }, { status: 400 });
        }

        const previewUrl = await createSignedReadUrl(storageRef, 900);
        return NextResponse.json({
          url: storageRef,
          previewUrl,
          type: ext === '.docx' ? 'docx' : 'pdf',
          originalName,
          size: buffer.length,
        });
      }

      return NextResponse.json({ error: 'Invalid upload action' }, { status: 400 });
    }

    // Mode B: Multipart FormData upload (for small files <= 4 MB and integration tests)
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
    }

    const originalName = file.name;
    const ext = path.extname(originalName).toLowerCase();

    if (ext !== '.pdf' && ext !== '.docx') {
      return NextResponse.json(
        { error: 'Only PDF (.pdf) and Word (.docx) files are supported for question papers' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const magicCheck = validateMagicBytes(buffer, ext);
    if (!magicCheck.valid) {
      return NextResponse.json({ error: magicCheck.error }, { status: 400 });
    }

    const { base } = sanitizeFileName(originalName, ext);
    const objectKey = `papers/${user.userId}_${Date.now()}_${base}${ext}`;
    const mimeType =
      ext === '.docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/pdf';

    const storageRef = await uploadBufferToPrivateStorage({
      bucket: PAPERS_BUCKET,
      objectKey,
      buffer,
      contentType: mimeType,
    });

    const previewUrl = await createSignedReadUrl(storageRef, 900);

    return NextResponse.json({
      url: storageRef,
      previewUrl,
      type: ext === '.docx' ? 'docx' : 'pdf',
      originalName,
      size: file.size,
    });
  } catch (error: any) {
    console.error('Upload paper error:', error);
    return NextResponse.json({ error: error.message || 'File upload failed' }, { status: 500 });
  }
}
