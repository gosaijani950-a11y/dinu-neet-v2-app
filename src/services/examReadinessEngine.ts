// src/services/examReadinessEngine.ts
// Unified NEET UG 2027 Readiness & Daily Action Engine

import { computeAdaptiveStudyPlan, AdaptiveRecommendation } from './adaptiveStudyPlanner';
import {
  analyzeSubjectPerformance,
  estimateNeetCompositeScore,
  SubjectDiagnostic,
  SubjectName,
  SubjectPerformanceInput,
} from './neetRankTelemetry';
import { generatePostMortemReport, PostMortemReport, QuestionAttemptTrace } from './cbtPostMortemEngine';

export interface UnifiedReadinessSnapshot {
  projectedScore: number;
  gapTo650: number;
  readinessTier: ReturnType<typeof estimateNeetCompositeScore>['readinessTier'];
  subjectDiagnostics: SubjectDiagnostic[];
  adaptivePlan: AdaptiveRecommendation;
  postMortem: PostMortemReport;
  topActionItems: string[];
}

export function buildUnifiedReadinessSnapshot(params: {
  subjects: SubjectPerformanceInput[];
  traces: QuestionAttemptTrace[];
  dueMistakeCount: number;
}): UnifiedReadinessSnapshot {
  const orderedSubjects: SubjectName[] = ['Physics', 'Chemistry', 'Botany', 'Zoology'];
  const subjectMap = new Map(params.subjects.map((s) => [s.subject, s]));

  const subjectDiagnostics = orderedSubjects.map((subj) => {
    const found = subjectMap.get(subj) || {
      subject: subj,
      correct: 0,
      wrong: 0,
      avgTimeSec: 60,
      mistakeCount: 0,
    };
    return analyzeSubjectPerformance(found);
  });

  const composite = estimateNeetCompositeScore(subjectDiagnostics);
  const postMortem = generatePostMortemReport(params.traces);

  const adaptivePlan = computeAdaptiveStudyPlan({
    correctCount: postMortem.correctCount,
    wrongCount: postMortem.wrongCount,
    unattemptedCount: postMortem.skippedCount,
    avgSecondsPerQuestion: postMortem.avgPaceSec,
    dueMistakeCount: params.dueMistakeCount,
  });

  const topActionItems: string[] = [];
  if (params.dueMistakeCount > 0) {
    topActionItems.push(`Review ${params.dueMistakeCount} due Mistake Notebook questions (3-7-21d cycle).`);
  }
  if (postMortem.recoverableMarks > 0) {
    topActionItems.push(`Recover ~${postMortem.recoverableMarks} marks by fixing unforced traps & switches.`);
  }
  const weakestDiag = [...subjectDiagnostics].sort((a, b) => a.efficiencyIndex - b.efficiencyIndex)[0];
  if (weakestDiag) {
    topActionItems.push(weakestDiag.nextDrillStrategy);
  }
  if (topActionItems.length === 0) {
    topActionItems.push(adaptivePlan.priorityAction);
  }

  return {
    projectedScore: composite.projectedTotal,
    gapTo650: composite.targetGapTo650,
    readinessTier: composite.readinessTier,
    subjectDiagnostics,
    adaptivePlan,
    postMortem,
    topActionItems: topActionItems.slice(0, 3),
  };
}
