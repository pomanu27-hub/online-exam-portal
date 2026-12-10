import { describe, it, expect } from 'vitest';
import { getExamTiming, SERVER_GRACE_MS } from './examSession';

describe('getExamTiming', () => {
  it('computes accurate remaining seconds while exam is active', () => {
    const startedAt = new Date('2026-12-08T10:00:00.000Z');
    const nowMs = new Date('2026-12-08T10:05:00.000Z').getTime(); // 5 mins elapsed
    const timing = getExamTiming(startedAt, 20, nowMs);

    expect(timing.remainingSeconds).toBe(15 * 60);
    expect(timing.isExpired).toBe(false);
    expect(timing.isHardExpired).toBe(false);
  });

  it('marks isExpired=true at deadline but within grace period', () => {
    const startedAt = new Date('2026-12-08T10:00:00.000Z');
    const nowMs = new Date('2026-12-08T10:20:05.000Z').getTime(); // 5s past 20 min
    const timing = getExamTiming(startedAt, 20, nowMs);

    expect(timing.remainingSeconds).toBe(0);
    expect(timing.isExpired).toBe(true);
    expect(timing.isHardExpired).toBe(false);
  });

  it('marks isHardExpired=true after deadline + grace period', () => {
    const startedAt = new Date('2026-12-08T10:00:00.000Z');
    const nowMs =
      new Date('2026-12-08T10:20:00.000Z').getTime() + SERVER_GRACE_MS + 1000;
    const timing = getExamTiming(startedAt, 20, nowMs);

    expect(timing.remainingSeconds).toBe(0);
    expect(timing.isExpired).toBe(true);
    expect(timing.isHardExpired).toBe(true);
  });
});
