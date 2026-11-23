import { describe, it, expect } from 'vitest';
import { calculateMcqScore } from './scoring';

describe('calculateMcqScore', () => {
  const sampleQuestions = [
    { questionNumber: 1, correctOption: 'A' },
    { questionNumber: 2, correctOption: 'B' },
    { questionNumber: 3, correctOption: 'C' },
    { questionNumber: 4, correctOption: 'D' },
  ];

  it('calculates full marks when all answers are correct', () => {
    const answers = { 1: 'A', 2: 'B', 3: 'C', 4: 'D' };
    const result = calculateMcqScore(sampleQuestions, answers, {
      marksPerCorrect: 1,
      negativeMarksPerWrong: 0.25,
    });

    expect(result.correctCount).toBe(4);
    expect(result.wrongCount).toBe(0);
    expect(result.skippedCount).toBe(0);
    expect(result.negativeDeductions).toBe(0);
    expect(result.finalScore).toBe(4);
  });

  it('calculates correct score with wrong answers and negative marks (0.25 default)', () => {
    // 2 correct (2 marks), 2 wrong (-0.5 marks) => raw 1.5 => final 1.5
    const answers = { 1: 'A', 2: 'B', 3: 'A', 4: 'B' };
    const result = calculateMcqScore(sampleQuestions, answers, {
      marksPerCorrect: 1,
      negativeMarksPerWrong: 0.25,
    });

    expect(result.correctCount).toBe(2);
    expect(result.wrongCount).toBe(2);
    expect(result.skippedCount).toBe(0);
    expect(result.negativeDeductions).toBe(0.5);
    expect(result.finalScore).toBe(1.5);
  });

  it('does not penalize skipped questions', () => {
    // 2 correct, 2 skipped => 2 marks, 0 negative deductions
    const answers = { 1: 'A', 2: 'B' };
    const result = calculateMcqScore(sampleQuestions, answers, {
      marksPerCorrect: 1,
      negativeMarksPerWrong: 0.25,
    });

    expect(result.correctCount).toBe(2);
    expect(result.wrongCount).toBe(0);
    expect(result.skippedCount).toBe(2);
    expect(result.negativeDeductions).toBe(0);
    expect(result.finalScore).toBe(2);
  });

  it('ensures final score is never below 0 even when wrong answers exceed correct marks', () => {
    // 1 correct (1 mark), 3 wrong (-3 * 0.5 = -1.5) => raw -0.5 => final 0
    const answers = { 1: 'A', 2: 'A', 3: 'A', 4: 'A' };
    const result = calculateMcqScore(sampleQuestions, answers, {
      marksPerCorrect: 1,
      negativeMarksPerWrong: 0.5,
    });

    expect(result.correctCount).toBe(1);
    expect(result.wrongCount).toBe(3);
    expect(result.rawScore).toBe(-0.5);
    expect(result.finalScore).toBe(0); // never below 0 rule
  });

  it('handles negative mark = 0 (no negative marking)', () => {
    const answers = { 1: 'A', 2: 'C', 3: 'B', 4: 'D' }; // 1 and 4 correct, 2 and 3 wrong
    const result = calculateMcqScore(sampleQuestions, answers, {
      marksPerCorrect: 2,
      negativeMarksPerWrong: 0,
    });

    expect(result.correctCount).toBe(2);
    expect(result.wrongCount).toBe(2);
    expect(result.negativeDeductions).toBe(0);
    expect(result.finalScore).toBe(4);
  });

  it('handles case-insensitive and trimmed inputs', () => {
    const answers = { 1: ' a ', 2: 'b' };
    const result = calculateMcqScore(sampleQuestions, answers, {
      marksPerCorrect: 1,
      negativeMarksPerWrong: 0.25,
    });

    expect(result.correctCount).toBe(2);
  });
});
