import { createClient, SupabaseClient } from '@supabase/supabase-js';
import path from 'path';

export const MAX_UPLOAD_SIZE = 20 * 1024 * 1024; // 20 MB
export const MAX_COVER_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_BANNER_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB

export const PAPERS_BUCKET = process.env.SUPABASE_PAPERS_BUCKET || 'exam-papers';
export const SUBMISSIONS_BUCKET = process.env.SUPABASE_SUBMISSIONS_BUCKET || 'cq-submissions';
export const BANNERS_BUCKET = process.env.SUPABASE_BANNERS_BUCKET || 'homepage-banners';

export const BANNER_ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
export const BANNER_ALLOWED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const DEFAULT_SIGNED_URL_TTL = 900; // 15 minutes in seconds

// Test-only in-memory fallback store so offline unit tests can exercise upload/download without disk writes
const testMemoryObjects = new Map<string, { buffer: Buffer; contentType: string }>();
const ensuredBuckets = new Set<string>();

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabaseAdminClient(): SupabaseClient {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Supabase Storage is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function ensurePrivateBucket(bucket: string): Promise<void> {
  if (!isSupabaseStorageConfigured()) return;
  if (ensuredBuckets.has(bucket)) return;

  const supabase = getSupabaseAdminClient();
  const { data: existing, error: getErr } = await supabase.storage.getBucket(bucket);

  if (!existing && getErr) {
    const { error: createErr } = await supabase.storage.createBucket(bucket, {
      public: false,
      fileSizeLimit: MAX_UPLOAD_SIZE,
    });
    if (createErr && !createErr.message?.toLowerCase().includes('already exists')) {
      throw new Error(`Failed to initialize private storage bucket "${bucket}": ${createErr.message}`);
    }
  } else if (existing && existing.public) {
    // Enforce private visibility if bucket previously existed as public
    await supabase.storage.updateBucket(bucket, {
      public: false,
      fileSizeLimit: MAX_UPLOAD_SIZE,
    });
  }

  ensuredBuckets.add(bucket);
}

export function makeStorageRef(bucket: string, objectKey: string): string {
  const cleanKey = objectKey.replace(/^\/+/, '');
  return `storage://${bucket}/${cleanKey}`;
}

export function parseStorageRef(ref: string | null | undefined): { bucket: string; key: string } | null {
  if (!ref || typeof ref !== 'string') return null;

  if (ref.startsWith('storage://')) {
    const withoutScheme = ref.slice('storage://'.length);
    const slashIdx = withoutScheme.indexOf('/');
    if (slashIdx <= 0) return null;
    const bucket = withoutScheme.slice(0, slashIdx);
    const key = withoutScheme.slice(slashIdx + 1).replace(/^\/+/, '');
    if (!isAllowedBucket(bucket) || !isSafeObjectKey(key)) return null;
    return { bucket, key };
  }

  return null;
}

/**
 * Normalizes either a `storage://<bucket>/<key>` reference OR a previously signed Supabase URL
 * belonging to our own Supabase project back into the canonical `storage://<bucket>/<key>` string
 * so temporary signed URLs are never persisted in Postgres.
 */
export function normalizeStorageRef(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('storage://')) {
    const parsed = parseStorageRef(trimmed);
    return parsed ? makeStorageRef(parsed.bucket, parsed.key) : trimmed;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  if (supabaseUrl && trimmed.startsWith(supabaseUrl)) {
    try {
      const u = new URL(trimmed);
      const signMatch = u.pathname.match(/\/storage\/v1\/object\/(?:sign|authenticated)\/([^/]+)\/(.+)$/);
      if (signMatch) {
        const bucket = decodeURIComponent(signMatch[1]);
        const key = decodeURIComponent(signMatch[2]);
        if (isAllowedBucket(bucket) && isSafeObjectKey(key)) {
          return makeStorageRef(bucket, key);
        }
      }
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

export function isAllowedBucket(bucket: string): boolean {
  return bucket === PAPERS_BUCKET || bucket === SUBMISSIONS_BUCKET;
}

export function isSafeObjectKey(key: string): boolean {
  if (!key || key.includes('..') || key.includes('\\') || key.startsWith('/')) {
    return false;
  }
  return true;
}

export function sanitizeFileName(fileName: string, fallbackExt = ''): { base: string; ext: string } {
  const ext = (path.extname(fileName) || fallbackExt).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const rawBase = path.basename(fileName, path.extname(fileName));
  const base = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_') || 'file';
  return { base: base.slice(0, 80), ext };
}

export function validateMagicBytes(buffer: Buffer, ext: string): { valid: boolean; error?: string } {
  if (ext === '.pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return {
        valid: false,
        error: 'Invalid PDF file content. Please upload a valid PDF document.',
      };
    }
  } else if (ext === '.docx') {
    if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      return {
        valid: false,
        error: 'Invalid Word (.docx) file content. Please upload a valid .docx document.',
      };
    }
  }
  return { valid: true };
}

export async function createSignedUploadTarget(params: {
  bucket: string;
  objectKey: string;
}): Promise<{ uploadUrl: string; token: string; storageRef: string }> {
  const { bucket, objectKey } = params;
  if (!isAllowedBucket(bucket) || !isSafeObjectKey(objectKey)) {
    throw new Error('Invalid storage target');
  }

  if (!isSupabaseStorageConfigured()) {
    throw new Error(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  await ensurePrivateBucket(bucket);
  const supabase = getSupabaseAdminClient();

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(objectKey, { upsert: true });

  if (error || !data) {
    throw new Error(error?.message || 'Failed to generate signed upload URL');
  }

  return {
    uploadUrl: data.signedUrl,
    token: data.token,
    storageRef: makeStorageRef(bucket, objectKey),
  };
}

export async function uploadBufferToPrivateStorage(params: {
  bucket: string;
  objectKey: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  const { bucket, objectKey, buffer, contentType } = params;
  if (!isAllowedBucket(bucket) || !isSafeObjectKey(objectKey)) {
    throw new Error('Invalid storage target');
  }

  const ref = makeStorageRef(bucket, objectKey);

  if (!isSupabaseStorageConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      testMemoryObjects.set(ref, { buffer, contentType });
      return ref;
    }
    throw new Error(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  await ensurePrivateBucket(bucket);
  const supabase = getSupabaseAdminClient();

  const { error } = await supabase.storage.from(bucket).upload(objectKey, buffer, {
    contentType: contentType || 'application/octet-stream',
    upsert: true,
  });

  if (error) {
    throw new Error(`Private storage upload failed: ${error.message}`);
  }

  return ref;
}

export async function downloadBufferFromPrivateStorage(storageRef: string): Promise<Buffer | null> {
  const parsed = parseStorageRef(storageRef);
  if (!parsed) return null;

  if (!isSupabaseStorageConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      return testMemoryObjects.get(storageRef)?.buffer || null;
    }
    throw new Error(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.storage.from(parsed.bucket).download(parsed.key);
  if (error || !data) return null;

  return Buffer.from(await data.arrayBuffer());
}

export async function deleteFromPrivateStorage(storageRef: string | null | undefined): Promise<void> {
  const parsed = parseStorageRef(storageRef);
  if (!parsed) return;

  if (!isSupabaseStorageConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      testMemoryObjects.delete(makeStorageRef(parsed.bucket, parsed.key));
    }
    return;
  }

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.storage.from(parsed.bucket).remove([parsed.key]);
  if (error) {
    console.warn(`Failed to delete object ${parsed.bucket}/${parsed.key}:`, error.message);
  }
}

export async function createSignedReadUrl(
  storageRef: string | null | undefined,
  expiresInSeconds = DEFAULT_SIGNED_URL_TTL
): Promise<string | null> {
  if (!storageRef) return null;

  const parsed = parseStorageRef(storageRef);
  if (!parsed) {
    // Preserve non-storage paths (e.g., if legacy relative path or already-resolved URL)
    return storageRef;
  }

  const clampedTtl = Math.min(3600 * 4, Math.max(60, Math.round(expiresInSeconds)));

  if (!isSupabaseStorageConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      return `https://mock-supabase.local/storage/v1/object/sign/${parsed.bucket}/${parsed.key}?token=test-signed&expires=${clampedTtl}`;
    }
    return null;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.storage
    .from(parsed.bucket)
    .createSignedUrl(parsed.key, clampedTtl);

  if (error || !data?.signedUrl) {
    console.warn(`Failed to create signed URL for ${parsed.bucket}/${parsed.key}:`, error?.message);
    return null;
  }

  return data.signedUrl;
}

export async function ensurePublicBannerBucket(): Promise<void> {
  if (!isSupabaseStorageConfigured()) return;
  if (ensuredBuckets.has(BANNERS_BUCKET)) return;

  const supabase = getSupabaseAdminClient();
  const { data: existing, error: getErr } = await supabase.storage.getBucket(BANNERS_BUCKET);

  if (!existing && getErr) {
    const { error: createErr } = await supabase.storage.createBucket(BANNERS_BUCKET, {
      public: true,
      fileSizeLimit: MAX_BANNER_IMAGE_SIZE,
      allowedMimeTypes: BANNER_ALLOWED_MIMES,
    });
    if (createErr && !createErr.message?.toLowerCase().includes('already exists')) {
      throw new Error(`Failed to initialize public banner bucket: ${createErr.message}`);
    }
  } else if (existing && !existing.public) {
    await supabase.storage.updateBucket(BANNERS_BUCKET, {
      public: true,
      fileSizeLimit: MAX_BANNER_IMAGE_SIZE,
      allowedMimeTypes: BANNER_ALLOWED_MIMES,
    });
  }

  ensuredBuckets.add(BANNERS_BUCKET);
}

export function parseBannerStorageRef(input: string | null | undefined): { bucket: string; key: string } | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();

  if (trimmed.startsWith(`storage://${BANNERS_BUCKET}/`)) {
    const key = trimmed.slice(`storage://${BANNERS_BUCKET}/`.length).replace(/^\/+/, '');
    return isSafeObjectKey(key) ? { bucket: BANNERS_BUCKET, key } : null;
  }

  const publicMarker = `/storage/v1/object/public/${BANNERS_BUCKET}/`;
  const idx = trimmed.indexOf(publicMarker);
  if (idx !== -1) {
    const key = decodeURIComponent(trimmed.slice(idx + publicMarker.length).split('?')[0]).replace(/^\/+/, '');
    return isSafeObjectKey(key) ? { bucket: BANNERS_BUCKET, key } : null;
  }

  return null;
}

export function validateBannerImageFile(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): { valid: boolean; ext: string; contentType: string; error?: string } {
  if (!buffer || buffer.length === 0) {
    return { valid: false, ext: '', contentType: '', error: 'Uploaded image file is empty.' };
  }
  if (buffer.length > MAX_BANNER_IMAGE_SIZE) {
    return {
      valid: false,
      ext: '',
      contentType: '',
      error: `Banner image exceeds the ${Math.round(MAX_BANNER_IMAGE_SIZE / (1024 * 1024))} MB size limit.`,
    };
  }

  const { ext } = sanitizeFileName(fileName);
  const normalizedExt = ext || (
    mimeType === 'image/png' ? '.png'
    : mimeType === 'image/webp' ? '.webp'
    : mimeType === 'image/avif' ? '.avif'
    : mimeType === 'image/jpeg' ? '.jpg'
    : ''
  );

  if (!BANNER_ALLOWED_EXTENSIONS.has(normalizedExt)) {
    return {
      valid: false,
      ext: normalizedExt,
      contentType: '',
      error: 'Unsupported banner image format. Allowed: JPG, JPEG, PNG, WEBP, AVIF.',
    };
  }

  if (mimeType && !BANNER_ALLOWED_MIMES.includes(mimeType.toLowerCase()) && mimeType !== 'application/octet-stream') {
    return {
      valid: false,
      ext: normalizedExt,
      contentType: '',
      error: `Unsupported image MIME type "${mimeType}".`,
    };
  }

  // Magic-byte validation to reject spoofed non-image files
  if (normalizedExt === '.jpg' || normalizedExt === '.jpeg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { valid: false, ext: normalizedExt, contentType: '', error: 'Invalid JPEG file header.' };
    }
    return { valid: true, ext: normalizedExt, contentType: 'image/jpeg' };
  }

  if (normalizedExt === '.png') {
    if (
      buffer.length < 8 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return { valid: false, ext: normalizedExt, contentType: '', error: 'Invalid PNG file header.' };
    }
    return { valid: true, ext: normalizedExt, contentType: 'image/png' };
  }

  if (normalizedExt === '.webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    if (buffer.length < 12 || riff !== 'RIFF' || webp !== 'WEBP') {
      return { valid: false, ext: normalizedExt, contentType: '', error: 'Invalid WEBP file header.' };
    }
    return { valid: true, ext: normalizedExt, contentType: 'image/webp' };
  }

  if (normalizedExt === '.avif') {
    const box = buffer.subarray(4, 12).toString('ascii');
    if (buffer.length < 12 || (!box.includes('ftypavif') && !box.includes('ftypavis'))) {
      return { valid: false, ext: normalizedExt, contentType: '', error: 'Invalid AVIF file header.' };
    }
    return { valid: true, ext: normalizedExt, contentType: 'image/avif' };
  }

  return { valid: false, ext: normalizedExt, contentType: '', error: 'Unsupported image format.' };
}

export async function uploadBannerToPublicStorage(params: {
  objectKey: string;
  buffer: Buffer;
  contentType: string;
}): Promise<{ storageRef: string; publicUrl: string }> {
  const { objectKey, buffer, contentType } = params;
  if (!isSafeObjectKey(objectKey)) {
    throw new Error('Invalid banner object key.');
  }

  const storageRef = makeStorageRef(BANNERS_BUCKET, objectKey);

  if (!isSupabaseStorageConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      testMemoryObjects.set(storageRef, { buffer, contentType });
      return {
        storageRef,
        publicUrl: `https://mock-supabase.local/storage/v1/object/public/${BANNERS_BUCKET}/${objectKey}`,
      };
    }
    throw new Error(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  await ensurePublicBannerBucket();
  const supabase = getSupabaseAdminClient();

  const { error } = await supabase.storage.from(BANNERS_BUCKET).upload(objectKey, buffer, {
    contentType: contentType || 'image/jpeg',
    cacheControl: '3600',
    upsert: true,
  });

  if (error) {
    throw new Error(`Banner storage upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(BANNERS_BUCKET).getPublicUrl(objectKey);
  return {
    storageRef,
    publicUrl: data.publicUrl,
  };
}

export async function deleteBannerFromPublicStorage(
  imageUrlOrRef: string | null | undefined
): Promise<boolean> {
  const parsed = parseBannerStorageRef(imageUrlOrRef);
  if (!parsed) return false;

  if (!isSupabaseStorageConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      testMemoryObjects.delete(makeStorageRef(parsed.bucket, parsed.key));
      return true;
    }
    return false;
  }

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.storage.from(parsed.bucket).remove([parsed.key]);
  if (error) {
    console.warn(`Failed to delete banner object ${parsed.bucket}/${parsed.key}:`, error.message);
    return false;
  }
  return true;
}

export async function listUploadedBannerFiles(): Promise<Array<{ key: string; publicUrl: string; updatedAt: string | null }>> {
  if (!isSupabaseStorageConfigured()) {
    const items: Array<{ key: string; publicUrl: string; updatedAt: string | null }> = [];
    for (const key of testMemoryObjects.keys()) {
      const parsed = parseBannerStorageRef(key);
      if (parsed) {
        items.push({
          key: parsed.key,
          publicUrl: `https://mock-supabase.local/storage/v1/object/public/${BANNERS_BUCKET}/${parsed.key}`,
          updatedAt: null,
        });
      }
    }
    return items;
  }

  try {
    await ensurePublicBannerBucket();
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase.storage.from(BANNERS_BUCKET).list('uploads', {
      limit: 100,
      sortBy: { column: 'updated_at', order: 'desc' },
    });
    if (error || !data) return [];

    return data
      .filter((item) => item.name && !item.name.startsWith('.'))
      .map((item) => {
        const key = `uploads/${item.name}`;
        const { data: pub } = supabase.storage.from(BANNERS_BUCKET).getPublicUrl(key);
        return {
          key,
          publicUrl: pub.publicUrl,
          updatedAt: item.updated_at || null,
        };
      });
  } catch {
    return [];
  }
}
