import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ENGINEERING_UNIVERSITIES } from './universities';
import {
  MAX_BANNER_IMAGE_SIZE,
  deleteBannerFromPublicStorage,
  parseBannerStorageRef,
  uploadBannerToPublicStorage,
  validateBannerImageFile,
} from './storage';
import {
  clampSlideDuration,
  isTeacherOrAdmin,
  isValidBannerImageUrl,
  sanitizeOptionalHttpUrl,
} from './banners';

describe('Engineering Universities & Homepage Banner Security', () => {
  const uploadedRefs: string[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    for (const ref of uploadedRefs.splice(0)) {
      await deleteBannerFromPublicStorage(ref);
    }
  });

  it('includes all 32 authentic engineering universities with verified local assets', () => {
    expect(ENGINEERING_UNIVERSITIES.length).toBeGreaterThanOrEqual(32);

    const requiredKeywords = [
      'MIT',
      'Stanford',
      'UC Berkeley',
      'Georgia Tech',
      'Caltech',
      'Carnegie Mellon',
      'University of Michigan',
      'UIUC',
      'Cambridge',
      'Oxford',
      'Imperial College London',
      'ETH Zurich',
      'EPFL',
      'TU Delft',
      'BUET',
      'SUST',
      'KUET',
      'CUET',
      'RUET',
      'MIST',
      'IIT Bombay',
      'IIT Delhi',
      'IIT Madras',
      'IIT Kanpur',
      'IIT Kharagpur',
      'IIT Roorkee',
      'National University of Singapore',
      'Nanyang Technological University',
      'Tsinghua University',
      'University of Tokyo',
      'University of Toronto',
      'University of Waterloo',
    ];

    const joined = ENGINEERING_UNIVERSITIES.map((u) => `${u.shortName} ${u.name}`).join('\n');
    for (const kw of requiredKeywords) {
      expect(joined).toContain(kw);
    }

    for (const uni of ENGINEERING_UNIVERSITIES) {
      expect(uni.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(uni.attribution.length).toBeGreaterThan(3);
      const localPath = path.join(process.cwd(), 'public', uni.image.replace(/^\//, ''));
      expect(fs.existsSync(localPath)).toBe(true);
      const stat = fs.statSync(localPath);
      expect(stat.size).toBeGreaterThan(10_000);
    }
  });

  it('restricts banner management strictly to TEACHER and ADMIN roles', () => {
    expect(isTeacherOrAdmin({ role: 'TEACHER' })).toBe(true);
    expect(isTeacherOrAdmin({ role: 'ADMIN' })).toBe(true);
    expect(isTeacherOrAdmin({ role: 'STUDENT' })).toBe(false);
    expect(isTeacherOrAdmin(null)).toBe(false);
    expect(isTeacherOrAdmin(undefined)).toBe(false);
  });

  it('validates banner image URLs, source URLs, and slideshow durations', () => {
    expect(isValidBannerImageUrl('/universities/mit.jpg')).toBe(true);
    expect(isValidBannerImageUrl('https://cdn.example.com/campus.webp')).toBe(true);
    expect(isValidBannerImageUrl('storage://homepage-banners/uploads/test.jpg')).toBe(true);
    expect(isValidBannerImageUrl('javascript:alert(1)')).toBe(false);
    expect(isValidBannerImageUrl('/../secret.jpg')).toBe(false);
    expect(isValidBannerImageUrl('//evil.com/banner.jpg')).toBe(false);

    expect(sanitizeOptionalHttpUrl('').valid).toBe(true);
    expect(sanitizeOptionalHttpUrl('https://commons.wikimedia.org/wiki/File:Test.jpg').valid).toBe(true);
    expect(sanitizeOptionalHttpUrl('javascript:alert(1)').valid).toBe(false);

    expect(clampSlideDuration(undefined)).toBe(5);
    expect(clampSlideDuration(1)).toBe(2);
    expect(clampSlideDuration(90)).toBe(30);
    expect(clampSlideDuration(7)).toBe(7);
  });

  it('validates image magic bytes and enforces the 10 MB banner size limit', () => {
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(validateBannerImageFile('campus.jpg', 'image/jpeg', validJpeg).valid).toBe(true);

    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(validateBannerImageFile('campus.png', 'image/png', validPng).valid).toBe(true);

    const spoofedPdf = Buffer.from('%PDF-1.7 fake image');
    const spoofRes = validateBannerImageFile('evil.jpg', 'image/jpeg', spoofedPdf);
    expect(spoofRes.valid).toBe(false);
    expect(spoofRes.error).toContain('Invalid JPEG');

    const exeRes = validateBannerImageFile('malware.exe', 'application/octet-stream', validJpeg);
    expect(exeRes.valid).toBe(false);

    const oversized = Buffer.alloc(MAX_BANNER_IMAGE_SIZE + 1024, 0xaa);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    const sizeRes = validateBannerImageFile('huge.jpg', 'image/jpeg', oversized);
    expect(sizeRes.valid).toBe(false);
    expect(sizeRes.error).toContain('10 MB');
  });

  it('handles banner storage refs safely and leaves built-in /universities paths untouched', async () => {
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const uploaded = await uploadBannerToPublicStorage({
      objectKey: 'uploads/unit-test-banner.jpg',
      buffer: validJpeg,
      contentType: 'image/jpeg',
    });
    uploadedRefs.push(uploaded.storageRef);

    expect(parseBannerStorageRef(uploaded.publicUrl)).toEqual({
      bucket: 'homepage-banners',
      key: 'uploads/unit-test-banner.jpg',
    });
    expect(parseBannerStorageRef('/universities/mit.jpg')).toBeNull();
    expect(await deleteBannerFromPublicStorage('/universities/mit.jpg')).toBe(false);
    expect(await deleteBannerFromPublicStorage(uploaded.publicUrl)).toBe(true);
  });

  it('denies unauthenticated (401) and STUDENT (403) requests at API route boundaries', async () => {
    const authMod = await import('./auth');
    const { GET: teacherGet, POST: teacherPost } = await import('@/app/api/teacher/banners/route');

    vi.spyOn(authMod, 'getCurrentUser').mockResolvedValueOnce(null);
    const reqUnauth = new NextRequest('http://localhost/api/teacher/banners');
    const resUnauth = await teacherGet(reqUnauth);
    expect(resUnauth.status).toBe(401);

    vi.spyOn(authMod, 'getCurrentUser').mockResolvedValueOnce({
      userId: 'stu-1',
      username: 'student1',
      name: 'Student One',
      role: 'STUDENT',
    });
    const reqStudent = new NextRequest('http://localhost/api/teacher/banners', {
      method: 'POST',
      body: JSON.stringify({
        universityName: 'MIT',
        title: 'Hack Attempt',
        imageUrl: '/universities/mit.jpg',
      }),
    });
    const resStudent = await teacherPost(reqStudent);
    expect(resStudent.status).toBe(403);
  });
});
