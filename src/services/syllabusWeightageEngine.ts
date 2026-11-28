// src/services/syllabusWeightageEngine.ts
// Ultra-Pro Chapter Weightage, Mastery Tiers & Syllabus Completion Engine for NEET UG 2027

export type MasteryTier = 'Mastered' | 'In Progress' | 'Needs NCERT' | 'Untouched';

export interface ChapterProgressInput {
  chapterId: string;
  chapterName: string;
  subject: 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';
  weightageScore: number; // 1 to 10 high-yield importance score
  questionsAttempted: number;
  correctAnswers: number;
}

export interface ChapterMasteryReport {
  chapterId: string;
  chapterName: string;
  subject: 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';
  weightageScore: number;
  accuracyPercent: number;
  masteryTier: MasteryTier;
  priorityScore: number; // Higher = should be prioritized next
  recommendedStep: string;
}

export function evaluateChapterMastery(input: ChapterProgressInput): ChapterMasteryReport {
  const attempted = Math.max(0, input.questionsAttempted);
  const correct = Math.max(0, Math.min(attempted, input.correctAnswers));
  const accuracyPercent = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

  let masteryTier: MasteryTier = 'Untouched';
  let recommendedStep = 'Start with Level 1 NCERT key points and 15 baseline MCQs.';

  if (attempted === 0) {
    masteryTier = 'Untouched';
    recommendedStep = 'Read NCERT summary & solve Level 1/2 PYQs to establish baseline.';
  } else if (attempted >= 25 && accuracyPercent >= 82) {
    masteryTier = 'Mastered';
    recommendedStep = 'Maintain with spaced 3-7-21d revision & Level 4 rank booster sets.';
  } else if (accuracyPercent < 60 && attempted >= 8) {
    masteryTier = 'Needs NCERT';
    recommendedStep = 'Pause heavy testing; re-read NCERT lines & fix conceptual traps.';
  } else {
    masteryTier = 'In Progress';
    recommendedStep = 'Solve 20 mixed PYQs & Assertion-Reason questions to cross 80% accuracy.';
  }

  const masteryGapMultiplier =
    masteryTier === 'Untouched'
      ? 1.0
      : masteryTier === 'Needs NCERT'
      ? 1.15
      : masteryTier === 'In Progress'
      ? 0.7
      : 0.25;

  const priorityScore = Math.round(input.weightageScore * masteryGapMultiplier * 10);

  return {
    chapterId: input.chapterId,
    chapterName: input.chapterName,
    subject: input.subject,
    weightageScore: input.weightageScore,
    accuracyPercent,
    masteryTier,
    priorityScore,
    recommendedStep,
  };
}

export function rankChaptersByImpact(chapters: ChapterProgressInput[]): {
  rankedChapters: ChapterMasteryReport[];
  overallCompletionPercent: number;
  masteredCount: number;
} {
  const rankedChapters = chapters
    .map(evaluateChapterMastery)
    .sort((a, b) => b.priorityScore - a.priorityScore || b.weightageScore - a.weightageScore);

  const masteredCount = rankedChapters.filter((c) => c.masteryTier === 'Mastered').length;
  const overallCompletionPercent =
    rankedChapters.length > 0 ? Math.round((masteredCount / rankedChapters.length) * 100) : 0;

  return {
    rankedChapters,
    overallCompletionPercent,
    masteredCount,
  };
}
