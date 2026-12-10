import { describe, it, expect, afterEach } from 'vitest';
import {
  MAX_UPLOAD_SIZE,
  PAPERS_BUCKET,
  SUBMISSIONS_BUCKET,
  createSignedReadUrl,
  deleteFromPrivateStorage,
  downloadBufferFromPrivateStorage,
  makeStorageRef,
  normalizeStorageRef,
  parseStorageRef,
  sanitizeFileName,
  uploadBufferToPrivateStorage,
  validateMagicBytes,
} from './storage';

describe('Private Cloud Storage & Security Helpers', () => {
  const createdRefs: string[] = [];

  afterEach(async () => {
    for (const ref of createdRefs.splice(0)) {
      await deleteFromPrivateStorage(ref);
    }
    delete process.env.SUPABASE_URL;
  });

  it('enforces 20 MB maximum upload constant and private bucket allowlist', () => {
    expect(MAX_UPLOAD_SIZE).toBe(20 * 1024 * 1024);

    const validRef = makeStorageRef(PAPERS_BUCKET, 'papers/demo.pdf');
    expect(validRef).toBe(`storage://${PAPERS_BUCKET}/papers/demo.pdf`);
    expect(parseStorageRef(validRef)).toEqual({
      bucket: PAPERS_BUCKET,
      key: 'papers/demo.pdf',
    });

    // Reject path traversal & unknown buckets
    expect(parseStorageRef(`storage://${PAPERS_BUCKET}/../secret.env`)).toBeNull();
    expect(parseStorageRef(`storage://${PAPERS_BUCKET}/papers\\evil.pdf`)).toBeNull();
    expect(parseStorageRef('storage://public-untrusted-bucket/file.pdf')).toBeNull();
    expect(parseStorageRef('/uploads/papers/demo.pdf')).toBeNull();
  });

  it('normalizes signed Supabase URLs back to canonical storage:// refs', () => {
    process.env.SUPABASE_URL = 'https://demo-project.supabase.co/';
    const signedUrl = `https://demo-project.supabase.co/storage/v1/object/sign/${SUBMISSIONS_BUCKET}/cq/exam1/sub1/answer.png?token=eyJhbGciOiJIUzI1NiJ9`;

    expect(normalizeStorageRef(signedUrl)).toBe(
      `storage://${SUBMISSIONS_BUCKET}/cq/exam1/sub1/answer.png`
    );
    expect(normalizeStorageRef(`storage://${PAPERS_BUCKET}/covers/banner.png`)).toBe(
      `storage://${PAPERS_BUCKET}/covers/banner.png`
    );
    expect(normalizeStorageRef('')).toBeNull();
    expect(normalizeStorageRef(null)).toBeNull();
  });

  it('sanitizes filenames and validates PDF/DOCX magic bytes', () => {
    expect(sanitizeFileName('../../evil paper (final).pdf')).toEqual({
      base: 'evil_paper__final_',
      ext: '.pdf',
    });

    expect(validateMagicBytes(Buffer.from('%PDF-1.4\n...'), '.pdf').valid).toBe(true);
    expect(validateMagicBytes(Buffer.from('<html>not a pdf'), '.pdf').valid).toBe(false);

    expect(validateMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04]), '.docx').valid).toBe(true);
    expect(validateMagicBytes(Buffer.from('not docx'), '.docx').valid).toBe(false);
  });

  it('uploads, downloads, generates time-limited signed URLs, and deletes private objects', async () => {
    const content = Buffer.from('%PDF-1.4\nPrivate Question Paper');
    const ref = await uploadBufferToPrivateStorage({
      bucket: PAPERS_BUCKET,
      objectKey: 'papers/unit_test_paper.pdf',
      buffer: content,
      contentType: 'application/pdf',
    });
    createdRefs.push(ref);

    expect(ref).toBe(`storage://${PAPERS_BUCKET}/papers/unit_test_paper.pdf`);

    const downloaded = await downloadBufferFromPrivateStorage(ref);
    expect(downloaded?.toString('utf-8')).toContain('Private Question Paper');

    const signedUrl = await createSignedReadUrl(ref, 900);
    expect(signedUrl).toContain('/storage/v1/object/sign/');
    expect(signedUrl).toContain('expires=900');

    // Clamp overly long or tiny TTLs into safe time-limited bounds (60s..14400s)
    const clampedHigh = await createSignedReadUrl(ref, 999999);
    expect(clampedHigh).toContain('expires=14400');

    await deleteFromPrivateStorage(ref);
    const afterDelete = await downloadBufferFromPrivateStorage(ref);
    expect(afterDelete).toBeNull();
  });
});
