// src/services/cbtPostMortemEngine.ts
// Ultra-Advanced Post-Mortem Diagnostic Engine for NEET UG 2027 Mock & Practice Attempts

export type ErrorCategory =
  | 'Concept Gap'
  | 'Calculation Slip'
  | 'Statement / NCERT Trap'
  | 'Option Switch Regret'
  | 'Time Rush';

export interface QuestionAttemptTrace {
  questionId: string;
  subject: 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';
  chapterName: string;
  isCorrect: boolean;
  isSkipped: boolean;
  timeSpentSec: number;
  optionSwitches: number;
  hadNcertTrap: boolean;
}

export interface PostMortemReport {
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  rawScore: number;
  accuracyRate: number;
  avgPaceSec: number;
  recoverableMarks: number;
  errorBreakdown: Record<ErrorCategory, number>;
  weakestChapters: { chapterName: string; subject: string; mistakes: number }[];
  actionPlan: string[];
}

export function classifyAttemptError(trace: QuestionAttemptTrace): ErrorCategory | null {
  if (trace.isCorrect || trace.isSkipped) return null;

  if (trace.optionSwitches >= 2) return 'Option Switch Regret';
  if (trace.hadNcertTrap) return 'Statement / NCERT Trap';
  if (trace.timeSpentSec < 25) return 'Time Rush';
  if (trace.subject === 'Physics' || trace.subject === 'Chemistry') {
    if (trace.timeSpentSec >= 25 && trace.timeSpentSec <= 95 && trace.optionSwitches === 0) {
      return 'Calculation Slip';
    }
  }
  return 'Concept Gap';
}

export function generatePostMortemReport(traces: QuestionAttemptTrace[]): PostMortemReport {
  const totalQuestions = traces.length;
  const skippedCount = traces.filter((t) => t.isSkipped).length;
  const attemptedList = traces.filter((t) => !t.isSkipped);
  const attemptedCount = attemptedList.length;

  const correctCount = attemptedList.filter((t) => t.isCorrect).length;
  const wrongCount = attemptedCount - correctCount;
  const rawScore = correctCount * 4 - wrongCount * 1;
  const accuracyRate = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;

  const totalTime = attemptedList.reduce((acc, t) => acc + Math.max(0, t.timeSpentSec), 0);
  const avgPaceSec = attemptedCount > 0 ? Math.round(totalTime / attemptedCount) : 0;

  const errorBreakdown: Record<ErrorCategory, number> = {
    'Concept Gap': 0,
    'Calculation Slip': 0,
    'Statement / NCERT Trap': 0,
    'Option Switch Regret': 0,
    'Time Rush': 0,
  };

  const chapterMistakeMap = new Map<string, { chapterName: string; subject: string; mistakes: number }>();

  for (const item of attemptedList) {
    if (!item.isCorrect) {
      const cat = classifyAttemptError(item);
      if (cat) errorBreakdown[cat] += 1;

      const key = `${item.subject}::${item.chapterName}`;
      const existing = chapterMistakeMap.get(key) || {
        chapterName: item.chapterName,
        subject: item.subject,
        mistakes: 0,
      };
      existing.mistakes += 1;
      chapterMistakeMap.set(key, existing);
    }
  }

  // Unforced errors (Calculation Slip, Statement Trap, Option Switch, Time Rush) carry high recovery potential (+5 per mistake: avoids -1 and gains +4)
  const unforcedCount =
    errorBreakdown['Calculation Slip'] +
    errorBreakdown['Statement / NCERT Trap'] +
    errorBreakdown['Option Switch Regret'] +
    errorBreakdown['Time Rush'];

  const recoverableMarks = unforcedCount * 5;

  const weakestChapters = Array.from(chapterMistakeMap.values())
    .sort((a, b) => b.mistakes - a.mistakes)
    .slice(0, 5);

  const actionPlan: string[] = [];
  if (errorBreakdown['Option Switch Regret'] >= 2) {
    actionPlan.push('Lock your first instinct unless a concrete NCERT line or formula contradiction is proven.');
  }
  if (errorBreakdown['Statement / NCERT Trap'] >= 2) {
    actionPlan.push('Underline qualifiers (only, always, except, 70S vs 80S) in Assertion-Reason & Statement MCQs.');
  }
  if (errorBreakdown['Calculation Slip'] >= 2) {
    actionPlan.push('Write units and intermediate steps cleanly in Physics/Physical Chemistry numericals.');
  }
  if (errorBreakdown['Time Rush'] >= 2) {
    actionPlan.push('Slow down on tricky questions; mark & review rather than rushing under 25s.');
  }
  if (errorBreakdown['Concept Gap'] >= 2) {
    actionPlan.push('Revisit NCERT theory & Level 1/2 PYQs for top mistake chapters before taking the next full mock.');
  }
  if (actionPlan.length === 0) {
    actionPlan.push('Clean accuracy profile—increase mock stamina and target Level 4 multi-concept sets.');
  }

  return {
    totalQuestions,
    attemptedCount,
    correctCount,
    wrongCount,
    skippedCount,
    rawScore,
    accuracyRate,
    avgPaceSec,
    recoverableMarks,
    errorBreakdown,
    weakestChapters,
    actionPlan,
  };
}
