export interface McqScoringQuestion {
  questionNumber: number;
  correctOption: string; // e.g. "A", "B", "C", "D"
}

export interface McqScoringConfig {
  marksPerCorrect: number; // e.g. 1
  negativeMarksPerWrong: number; // e.g. 0.25 (can be 0)
}

export interface McqScoringResult {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  rawScore: number;
  negativeDeductions: number;
  finalScore: number;
  details: {
    questionNumber: number;
    studentAnswer: string | null;
    correctAnswer: string;
    isCorrect: boolean;
    isWrong: boolean;
    isSkipped: boolean;
    marksAwarded: number;
  }[];
}

/**
 * Calculates MCQ score based on standard negative marking formula:
 * score = (correct * marksPerCorrect) - (wrong * negativeMarksPerWrong)
 * skipped answers receive 0.
 * finalScore is never negative (minimum 0).
 */
export function calculateMcqScore(
  questions: McqScoringQuestion[],
  studentAnswers: Record<number, string>, // questionNumber -> "A"|"B"|...
  config: McqScoringConfig
): McqScoringResult {
  const marksPerCorrect = Number(config.marksPerCorrect) || 0;
  const negativeMarksPerWrong = Math.max(0, Number(config.negativeMarksPerWrong) || 0);

  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;

  const details = questions.map((q) => {
    const studentAns = studentAnswers[q.questionNumber]?.trim().toUpperCase() || null;
    const correctAns = q.correctOption.trim().toUpperCase();

    if (!studentAns) {
      skippedCount++;
      return {
        questionNumber: q.questionNumber,
        studentAnswer: null,
        correctAnswer: correctAns,
        isCorrect: false,
        isWrong: false,
        isSkipped: true,
        marksAwarded: 0,
      };
    }

    if (studentAns === correctAns) {
      correctCount++;
      return {
        questionNumber: q.questionNumber,
        studentAnswer: studentAns,
        correctAnswer: correctAns,
        isCorrect: true,
        isWrong: false,
        isSkipped: false,
        marksAwarded: marksPerCorrect,
      };
    } else {
      wrongCount++;
      return {
        questionNumber: q.questionNumber,
        studentAnswer: studentAns,
        correctAnswer: correctAns,
        isCorrect: false,
        isWrong: true,
        isSkipped: false,
        marksAwarded: -negativeMarksPerWrong,
      };
    }
  });

  const negativeDeductions = Number((wrongCount * negativeMarksPerWrong).toFixed(4));
  const rawScore = Number((correctCount * marksPerCorrect - negativeDeductions).toFixed(4));
  // Formula: final MCQ score never below 0
  const finalScore = Math.max(0, rawScore);

  return {
    totalQuestions: questions.length,
    answeredCount: correctCount + wrongCount,
    correctCount,
    wrongCount,
    skippedCount,
    rawScore,
    negativeDeductions,
    finalScore: Number(finalScore.toFixed(2)),
    details,
  };
}
