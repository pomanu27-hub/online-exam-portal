import { prisma } from './prisma';
import { TokenPayload } from './auth';
import { ENGINEERING_UNIVERSITIES, UniversitySlide } from './universities';
import {
  BANNERS_BUCKET,
  deleteBannerFromPublicStorage,
  isSupabaseStorageConfigured,
  parseBannerStorageRef,
} from './storage';

export const DEFAULT_SLIDE_DURATION_SECONDS = 5;
export const MIN_SLIDE_DURATION_SECONDS = 2;
export const MAX_SLIDE_DURATION_SECONDS = 30;

export interface BannerRecordDTO {
  id: string;
  title: string;
  description: string | null;
  universityName: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  sourceUrl: string | null;
  attribution: string | null;
  displayOrder: number;
  isActive: boolean;
  duration: number;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export function isTeacherOrAdmin(user: Pick<TokenPayload, 'role'> | null | undefined): boolean {
  return Boolean(user && (user.role === 'TEACHER' || user.role === 'ADMIN'));
}

export function clampSlideDuration(input: unknown): number {
  const num = Number(input);
  if (!Number.isFinite(num)) return DEFAULT_SLIDE_DURATION_SECONDS;
  return Math.min(MAX_SLIDE_DURATION_SECONDS, Math.max(MIN_SLIDE_DURATION_SECONDS, Math.round(num)));
}

export function resolvePublicBannerUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  const parsed = parseBannerStorageRef(trimmed);
  if (parsed && trimmed.startsWith('storage://')) {
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
    if (supabaseUrl && isSupabaseStorageConfigured()) {
      return `${supabaseUrl}/storage/v1/object/public/${BANNERS_BUCKET}/${parsed.key}`;
    }
    return `https://mock-supabase.local/storage/v1/object/public/${BANNERS_BUCKET}/${parsed.key}`;
  }
  return trimmed;
}

export function isValidBannerImageUrl(input: unknown): input is string {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  if (trimmed.startsWith('/')) {
    // Allow built-in public paths like /universities/mit.jpg without path traversal
    return !trimmed.includes('..') && !trimmed.startsWith('//');
  }

  if (trimmed.startsWith(`storage://${BANNERS_BUCKET}/`)) {
    return Boolean(parseBannerStorageRef(trimmed));
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeOptionalHttpUrl(input: unknown): { valid: boolean; value: string | null } {
  if (input === null || input === undefined) {
    return { valid: true, value: null };
  }
  if (typeof input !== 'string') {
    return { valid: false, value: null };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }
  if (trimmed.length > 2048) {
    return { valid: false, value: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, value: null };
    }
    return { valid: true, value: trimmed };
  } catch {
    return { valid: false, value: null };
  }
}

export function inferBannerSlideRegion(locationOrText: string): 'International' | 'Bangladesh' {
  const lower = (locationOrText || '').toLowerCase();
  if (
    lower.includes('bangladesh') ||
    lower.includes('buet') ||
    lower.includes('sust') ||
    lower.includes('kuet') ||
    lower.includes('cuet') ||
    lower.includes('ruet') ||
    lower.includes('mist') ||
    lower.includes('dhaka') ||
    lower.includes('sylhet') ||
    lower.includes('khulna') ||
    lower.includes('chattogram') ||
    lower.includes('rajshahi')
  ) {
    return 'Bangladesh';
  }
  return 'International';
}

export function mapBannerToUniversitySlide(
  banner: {
    id: string;
    title: string;
    description: string | null;
    universityName: string;
    imageUrl: string;
    mobileImageUrl: string | null;
    sourceUrl: string | null;
    attribution: string | null;
    duration: number;
  }
): UniversitySlide {
  const builtIn = ENGINEERING_UNIVERSITIES.find(
    (u) =>
      u.image === banner.imageUrl ||
      u.name.toLowerCase() === banner.universityName.toLowerCase() ||
      u.shortName.toLowerCase() === banner.universityName.toLowerCase()
  );

  return {
    id: banner.id,
    shortName: builtIn?.shortName || banner.universityName,
    name: banner.universityName,
    title: banner.title,
    description: banner.description || builtIn?.description || banner.title,
    location: builtIn?.location || banner.title,
    region: builtIn?.region || inferBannerSlideRegion(`${banner.universityName} ${banner.title}`),
    image: resolvePublicBannerUrl(banner.imageUrl),
    mobileImage: banner.mobileImageUrl ? resolvePublicBannerUrl(banner.mobileImageUrl) : null,
    sourceUrl: banner.sourceUrl || builtIn?.sourceUrl || '',
    attribution: banner.attribution || builtIn?.attribution || 'ExamPortal Campus Showcase',
    license: builtIn?.license || 'Verified Photo',
    credit: banner.attribution || builtIn?.credit || 'Verified Photo',
    duration: clampSlideDuration(banner.duration),
  };
}

let activeSeedPromise: Promise<void> | null = null;

/**
 * Populates the initial 32 authentic engineering university banners into `homepage_banners`
 * only when the table is completely empty, keeping database operations idempotent.
 */
export async function ensureDefaultBannersSeeded(): Promise<void> {
  if (activeSeedPromise) {
    await activeSeedPromise;
    return;
  }

  activeSeedPromise = (async () => {
    try {
      const existingCount = await prisma.homepageBanner.count();
      if (existingCount > 0) return;

      await prisma.$transaction(async (tx) => {
        const recheck = await tx.homepageBanner.count();
        if (recheck > 0) return;

        await tx.homepageBanner.createMany({
          data: ENGINEERING_UNIVERSITIES.map((uni, idx) => ({
            title: uni.title,
            description: uni.description,
            universityName: uni.name,
            imageUrl: uni.image,
            mobileImageUrl: null,
            sourceUrl: uni.sourceUrl,
            attribution: `${uni.attribution} (${uni.license})`,
            displayOrder: idx,
            isActive: true,
            duration: uni.duration || DEFAULT_SLIDE_DURATION_SECONDS,
          })),
        });

        await tx.homepageBannerLog.create({
          data: {
            action: 'SEED',
            actorName: 'System Initializer',
            details: `Initialized ${ENGINEERING_UNIVERSITIES.length} authentic university banners`,
          },
        });
      });
    } finally {
      activeSeedPromise = null;
    }
  })();

  await activeSeedPromise;
}

export async function recordBannerAuditLog(params: {
  bannerId?: string | null;
  bannerTitle?: string | null;
  action: 'UPLOAD' | 'CREATE' | 'UPDATE' | 'REORDER' | 'TOGGLE' | 'DELETE' | 'SEED';
  actor?: Pick<TokenPayload, 'userId' | 'name'> | null;
  details: string;
}): Promise<void> {
  try {
    await prisma.homepageBannerLog.create({
      data: {
        bannerId: params.bannerId || null,
        bannerTitle: params.bannerTitle || null,
        action: params.action,
        actorId: params.actor?.userId || null,
        actorName: params.actor?.name || null,
        details: params.details,
      },
    });
  } catch (err) {
    console.warn('Failed to write homepage banner audit log:', err);
  }
}

/**
 * Deletes an uploaded banner image from Supabase Storage only if it is a custom upload
 * inside `homepage-banners` and no remaining banner row still references it.
 */
export async function cleanupOrphanedBannerImage(imageUrl: string | null | undefined): Promise<boolean> {
  if (!imageUrl) return false;
  const parsed = parseBannerStorageRef(imageUrl);
  if (!parsed) {
    // Never delete built-in static /universities/*.jpg or external Wikimedia URLs
    return false;
  }

  const publicVariant = resolvePublicBannerUrl(imageUrl);
  const storageVariant = `storage://${parsed.bucket}/${parsed.key}`;

  const stillReferenced = await prisma.homepageBanner.count({
    where: {
      OR: [
        { imageUrl },
        { mobileImageUrl: imageUrl },
        { imageUrl: publicVariant },
        { mobileImageUrl: publicVariant },
        { imageUrl: storageVariant },
        { mobileImageUrl: storageVariant },
      ],
    },
  });

  if (stillReferenced > 0) {
    return false;
  }

  return deleteBannerFromPublicStorage(imageUrl);
}
