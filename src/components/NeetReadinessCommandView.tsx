// src/components/NeetReadinessCommandView.tsx
// Ultra-Advanced NEET UG 2027 Readiness, Post-Mortem & Chapter Weightage Dashboard

import React, { useMemo } from 'react';
import { buildUnifiedReadinessSnapshot } from '../services/examReadinessEngine';
import { SubjectPerformanceInput } from '../services/neetRankTelemetry';
import { QuestionAttemptTrace } from '../services/cbtPostMortemEngine';
import { ChapterProgressInput, rankChaptersByImpact } from '../services/syllabusWeightageEngine';

interface NeetReadinessCommandViewProps {
  subjectInputs?: SubjectPerformanceInput[];
  attemptTraces?: QuestionAttemptTrace[];
  chapterInputs?: ChapterProgressInput[];
  dueMistakeCount?: number;
  onStartRecommendedDrill?: () => void;
}

const DEFAULT_SUBJECTS: SubjectPerformanceInput[] = [
  { subject: 'Physics', correct: 28, wrong: 7, avgTimeSec: 68, mistakeCount: 4 },
  { subject: 'Chemistry', correct: 32, wrong: 6, avgTimeSec: 56, mistakeCount: 3 },
  { subject: 'Botany', correct: 36, wrong: 4, avgTimeSec: 44, mistakeCount: 2 },
  { subject: 'Zoology', correct: 35, wrong: 5, avgTimeSec: 46, mistakeCount: 2 },
];

const DEFAULT_TRACES: QuestionAttemptTrace[] = [
  {
    questionId: 'Q-BIO-01',
    subject: 'Botany',
    chapterName: 'Cell Cycle & Division',
    isCorrect: false,
    isSkipped: false,
    timeSpentSec: 32,
    optionSwitches: 2,
    hadNcertTrap: true,
  },
  {
    questionId: 'Q-PHY-02',
    subject: 'Physics',
    chapterName: 'Current Electricity',
    isCorrect: false,
    isSkipped: false,
    timeSpentSec: 54,
    optionSwitches: 0,
    hadNcertTrap: false,
  },
  {
    questionId: 'Q-CHEM-03',
    subject: 'Chemistry',
    chapterName: 'Chemical Kinetics',
    isCorrect: true,
    isSkipped: false,
    timeSpentSec: 49,
    optionSwitches: 0,
    hadNcertTrap: false,
  },
  {
    questionId: 'Q-ZOO-04',
    subject: 'Zoology',
    chapterName: 'Human Reproduction',
    isCorrect: false,
    isSkipped: false,
    timeSpentSec: 18,
    optionSwitches: 1,
    hadNcertTrap: true,
  },
];

const DEFAULT_CHAPTERS: ChapterProgressInput[] = [
  {
    chapterId: 'CH_BIO_CELL',
    chapterName: 'Cell: The Unit of Life',
    subject: 'Botany',
    weightageScore: 9,
    questionsAttempted: 30,
    correctAnswers: 26,
  },
  {
    chapterId: 'CH_PHY_ELC',
    chapterName: 'Electrostatics & Capacitance',
    subject: 'Physics',
    weightageScore: 9,
    questionsAttempted: 12,
    correctAnswers: 6,
  },
  {
    chapterId: 'CH_CHEM_EQ',
    chapterName: 'Chemical Equilibrium',
    subject: 'Chemistry',
    weightageScore: 8,
    questionsAttempted: 0,
    correctAnswers: 0,
  },
  {
    chapterId: 'CH_ZOO_PHYSIO',
    chapterName: 'Neural & Chemical Control',
    subject: 'Zoology',
    weightageScore: 8,
    questionsAttempted: 26,
    correctAnswers: 22,
  },
];

export const NeetReadinessCommandView: React.FC<NeetReadinessCommandViewProps> = ({
  subjectInputs = DEFAULT_SUBJECTS,
  attemptTraces = DEFAULT_TRACES,
  chapterInputs = DEFAULT_CHAPTERS,
  dueMistakeCount = 5,
  onStartRecommendedDrill,
}) => {
  const snapshot = useMemo(
    () =>
      buildUnifiedReadinessSnapshot({
        subjects: subjectInputs,
        traces: attemptTraces,
        dueMistakeCount,
      }),
    [subjectInputs, attemptTraces, dueMistakeCount]
  );

  const chapterSummary = useMemo(() => rankChaptersByImpact(chapterInputs), [chapterInputs]);

  return (
    <div className="p-3 space-y-4 pb-28 text-xs">
      {/* 1. COMPOSITE NEET 2027 READINESS BANNER */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950/70 to-cyan-950/50 border border-cyan-500/30 p-4 space-y-2.5 shadow-lg">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-wider text-cyan-400">
            🎯 NEET UG 2027 Readiness Index
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-black">
            {snapshot.readinessTier}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
            <div className="text-[10px] text-slate-400">Projected Score</div>
            <div className="text-lg font-black text-emerald-400">{snapshot.projectedScore} / 720</div>
          </div>
          <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
            <div className="text-[10px] text-slate-400">Gap to 650+</div>
            <div className="text-lg font-black text-amber-300">
              {snapshot.gapTo650 === 0 ? 'Target Met ✓' : `-${snapshot.gapTo650} pts`}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
            <div className="text-[10px] text-slate-400">Recoverable</div>
            <div className="text-lg font-black text-cyan-300">+{snapshot.postMortem.recoverableMarks}m</div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-200">
          <span className="font-black text-cyan-400">Recommended Level: L{snapshot.adaptivePlan.recommendedLevel}</span>{' '}
          • <span className="text-amber-300 font-bold">Tukka Risk: {snapshot.adaptivePlan.tukkaRiskLevel}</span> •{' '}
          <span className="text-emerald-300">{snapshot.adaptivePlan.projectedTargetBand}</span>
        </div>

        {onStartRecommendedDrill && (
          <button
            onClick={onStartRecommendedDrill}
            className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs active:scale-95 transition"
          >
            ⚡ Launch Recommended Level {snapshot.adaptivePlan.recommendedLevel} Drill
          </button>
        )}
      </div>

      {/* 2. TOP 3 IMMEDIATE ACTION ITEMS */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
        <div className="font-black text-amber-400">🚀 Top 3 Priority Actions Today</div>
        <div className="space-y-1.5">
          {snapshot.topActionItems.map((act, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/90 text-[11px] text-slate-200 flex items-start gap-2"
            >
              <span className="font-black text-cyan-400 shrink-0">#{idx + 1}</span>
              <span>{act}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. SUBJECT-WISE DIAGNOSTIC MATRIX */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
        <div className="font-black text-emerald-400">🧪 Subject-Wise Efficiency & Bottlenecks</div>
        <div className="grid grid-cols-2 gap-2">
          {snapshot.subjectDiagnostics.map((diag) => (
            <div
              key={diag.subject}
              className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-[11px]"
            >
              <div className="flex items-center justify-between font-black">
                <span className="text-white">{diag.subject}</span>
                <span className="text-cyan-400">{diag.efficiencyIndex}/100</span>
              </div>
              <div className="text-[10px] text-slate-400">
                Acc: <b className="text-emerald-400">{diag.accuracy}%</b> • Net: <b>{diag.netScore}</b>
              </div>
              <div className="inline-block px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                {diag.primaryBottleneck}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. POST-MORTEM ERROR TAXONOMY */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-black text-rose-400">🔬 CBT Error Post-Mortem Breakdown</span>
          <span className="text-[10px] text-slate-400">Avg Pace: {snapshot.postMortem.avgPaceSec}s/Q</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          {Object.entries(snapshot.postMortem.errorBreakdown).map(([label, count]) => (
            <div
              key={label}
              className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800"
            >
              <span className="text-slate-300 truncate pr-2">{label}</span>
              <span className="font-black text-rose-400 shrink-0">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 5. CHAPTER WEIGHTAGE & MASTERY PRIORITY */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-black text-indigo-400">📚 High-Yield Chapter Priority</span>
          <span className="text-[10px] text-emerald-400 font-bold">
            Mastered: {chapterSummary.masteredCount}/{chapterSummary.rankedChapters.length} (
            {chapterSummary.overallCompletionPercent}%)
          </span>
        </div>
        <div className="space-y-1.5">
          {chapterSummary.rankedChapters.map((ch) => (
            <div
              key={ch.chapterId}
              className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-[11px]"
            >
              <div className="flex items-center justify-between font-bold">
                <span className="text-white truncate pr-2">
                  {ch.chapterName} <span className="text-[10px] text-slate-400">({ch.subject})</span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 shrink-0">
                  {ch.masteryTier}
                </span>
              </div>
              <div className="text-[10px] text-slate-400">
                Weight: <b>{ch.weightageScore}/10</b> • Acc: <b>{ch.accuracyPercent}%</b> • Impact Score:{' '}
                <b className="text-cyan-400">{ch.priorityScore}</b>
              </div>
              <div className="text-[10px] text-slate-300">{ch.recommendedStep}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
