// src/services/adaptiveStudyPlanner.ts
export interface StudySessionMetrics {
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  avgSecondsPerQuestion: number;
  dueMistakeCount: number;
}

export interface AdaptiveRecommendation {
  accuracyPercent: number;
  netMarks: number;
  tukkaRiskLevel: 'Low' | 'Moderate' | 'High';
  recommendedLevel: 1 | 2 | 3 | 4;
  priorityAction: string;
  projectedTargetBand: string;
}

export function computeAdaptiveStudyPlan(metrics: StudySessionMetrics): AdaptiveRecommendation {
  const attempted = Math.max(0, metrics.correctCount + metrics.wrongCount);
  const accuracyPercent = attempted > 0 ? Math.round((metrics.correctCount / attempted) * 100) : 0;
  const netMarks = metrics.correctCount * 4 - metrics.wrongCount * 1;

  const wrongRatio = attempted > 0 ? metrics.wrongCount / attempted : 0;
  const tukkaRiskLevel: 'Low' | 'Moderate' | 'High' =
    wrongRatio >= 0.35 ? 'High' : wrongRatio >= 0.2 ? 'Moderate' : 'Low';

  let recommendedLevel: 1 | 2 | 3 | 4 = 2;
  if (accuracyPercent < 60) recommendedLevel = 1;
  else if (accuracyPercent < 75) recommendedLevel = 2;
  else if (accuracyPercent < 86) recommendedLevel = 3;
  else recommendedLevel = 4;

  let priorityAction = 'Continue balanced NCERT + PYQ practice.';
  if (metrics.dueMistakeCount >= 5) {
    priorityAction = `Clear ${metrics.dueMistakeCount} due Mistake Notebook items first (3-7-21d cycle).`;
  } else if (tukkaRiskLevel === 'High') {
    priorityAction = 'High negative marking detected: pause blind guessing and verify NCERT statements.';
  } else if (metrics.avgSecondsPerQuestion > 75) {
    priorityAction = 'Speed drill needed: aim for under 60s per MCQ in 4D CBT mode.';
  } else if (accuracyPercent >= 85) {
    priorityAction = 'Push Level 4 Assertion-Reason & multi-concept rank boosters.';
  }

  const projectedTargetBand =
    accuracyPercent >= 88
      ? '660–700+ (AIIMS / Top Govt GMC Zone)'
      : accuracyPercent >= 76
      ? '580–655 (Competitive Govt GMC Zone)'
      : accuracyPercent >= 62
      ? '460–575 (Core Concept Rebuild Needed)'
      : 'Below 460 (Focus Level 1 NCERT Line-by-Line)';

  return {
    accuracyPercent,
    netMarks,
    tukkaRiskLevel,
    recommendedLevel,
    priorityAction,
    projectedTargetBand,
  };
}
