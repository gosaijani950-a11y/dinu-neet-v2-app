// src/services/neetRankTelemetry.ts
// Ultra-Advanced NEET UG 2027 Diagnostic, Subject Telemetry & Revision Prioritizer

export type SubjectName = 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';

export interface SubjectPerformanceInput {
  subject: SubjectName;
  correct: number;
  wrong: number;
  avgTimeSec: number;
  mistakeCount: number;
}

export interface SubjectDiagnostic {
  subject: SubjectName;
  attempted: number;
  accuracy: number;
  netScore: number;
  maxPossibleScore: number;
  efficiencyIndex: number; // 0 to 100 composite NEET readiness score
  primaryBottleneck: 'Accuracy' | 'Speed' | 'Negative Marking' | 'Revision Backlog' | 'On Track';
  nextDrillStrategy: string;
}

export interface MistakeReviewItem {
  question_id: string;
  subject?: string;
  chapter_name?: string;
  question_text?: string;
  stage?: number;
  nextReviewAt: number;
  savedAt?: number;
}

const SUBJECT_QUESTION_CAP: Record<SubjectName, number> = {
  Physics: 45,
  Chemistry: 45,
  Botany: 45,
  Zoology: 45,
};

export function analyzeSubjectPerformance(input: SubjectPerformanceInput): SubjectDiagnostic {
  const attempted = Math.max(0, input.correct + input.wrong);
  const accuracy = attempted > 0 ? Math.round((input.correct / attempted) * 100) : 0;
  const netScore = input.correct * 4 - input.wrong;
  const maxPossibleScore = SUBJECT_QUESTION_CAP[input.subject] * 4;

  const wrongShare = attempted > 0 ? input.wrong / attempted : 0;
  const speedPenalty = input.avgTimeSec > 70 ? Math.min(25, Math.round((input.avgTimeSec - 70) * 0.4)) : 0;
  const negativePenalty = Math.min(30, Math.round(wrongShare * 60));
  const backlogPenalty = Math.min(20, input.mistakeCount * 3);

  const rawIndex = Math.round(accuracy * 0.65 + (100 - speedPenalty) * 0.2 + (100 - negativePenalty) * 0.15 - backlogPenalty * 0.25);
  const efficiencyIndex = Math.max(0, Math.min(100, rawIndex));

  let primaryBottleneck: SubjectDiagnostic['primaryBottleneck'] = 'On Track';
  let nextDrillStrategy = `Maintain momentum in ${input.subject} with mixed PYQs & NCERT statements.`;

  if (input.mistakeCount >= 5) {
    primaryBottleneck = 'Revision Backlog';
    nextDrillStrategy = `Clear ${input.mistakeCount} due ${input.subject} mistakes in 3-7-21d queue before new sets.`;
  } else if (wrongShare >= 0.32 && attempted >= 5) {
    primaryBottleneck = 'Negative Marking';
    nextDrillStrategy = `Cut -1 traps in ${input.subject}: eliminate options only when NCERT/formula proof is clear.`;
  } else if (input.avgTimeSec > 75 && attempted >= 5) {
    primaryBottleneck = 'Speed';
    nextDrillStrategy = `Target <60s/question in ${input.subject} using formula shortcuts & elimination.`;
  } else if (accuracy < 65 && attempted >= 5) {
    primaryBottleneck = 'Accuracy';
    nextDrillStrategy = `Rebuild ${input.subject} fundamentals with Level 1 NCERT line-by-line & Level 2 PYQs.`;
  }

  return {
    subject: input.subject,
    attempted,
    accuracy,
    netScore,
    maxPossibleScore,
    efficiencyIndex,
    primaryBottleneck,
    nextDrillStrategy,
  };
}

export function prioritizeMistakeQueue(items: MistakeReviewItem[], nowMs: number = Date.now()): MistakeReviewItem[] {
  return [...items].sort((a, b) => {
    const aOverdue = Math.max(0, nowMs - a.nextReviewAt);
    const bOverdue = Math.max(0, nowMs - b.nextReviewAt);
    if (bOverdue !== aOverdue) return bOverdue - aOverdue;

    const aStage = a.stage ?? 1;
    const bStage = b.stage ?? 1;
    if (aStage !== bStage) return aStage - bStage;

    return (b.savedAt ?? 0) - (a.savedAt ?? 0);
  });
}

export function estimateNeetCompositeScore(diagnostics: SubjectDiagnostic[]): {
  projectedTotal: number;
  targetGapTo650: number;
  readinessTier: 'AIIMS Contender' | 'Top GMC Contender' | 'Rising Aspirant' | 'Foundation Builder';
} {
  const totalNet = diagnostics.reduce((acc, d) => acc + d.netScore, 0);
  const avgEfficiency =
    diagnostics.length > 0
      ? diagnostics.reduce((acc, d) => acc + d.efficiencyIndex, 0) / diagnostics.length
      : 0;

  // Blends actual net performance with weighted readiness projection (max 720)
  const projectedTotal = Math.max(
    0,
    Math.min(720, Math.round(totalNet * 0.45 + avgEfficiency * 5.4))
  );

  const targetGapTo650 = Math.max(0, 650 - projectedTotal);

  let readinessTier: 'AIIMS Contender' | 'Top GMC Contender' | 'Rising Aspirant' | 'Foundation Builder' =
    'Foundation Builder';
  if (projectedTotal >= 650) readinessTier = 'AIIMS Contender';
  else if (projectedTotal >= 585) readinessTier = 'Top GMC Contender';
  else if (projectedTotal >= 480) readinessTier = 'Rising Aspirant';

  return {
    projectedTotal,
    targetGapTo650,
    readinessTier,
  };
}
