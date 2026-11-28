// src/components/AdvancedPracticeEngine.tsx
import React, { useState, useEffect } from 'react';
import { offlineVault } from '../services/offlineVaultDB';

interface QuestionItem {
  id: string;
  chapter_name: string;
  subject: string;
  difficulty_level: number;
  question_text: string;
  options: string[];
  correct_index: number;
  explanation: string;
  ncert_ref?: string;
  trap_alert?: string;
  hint?: string;
}

const SAMPLE_QUESTIONS: QuestionItem[] = [
  {
    id: 'BIO_CELL_101',
    chapter_name: 'Cell: The Unit of Life',
    subject: 'Biology',
    difficulty_level: 3,
    question_text:
      'Statement I: Plasmid DNA confers certain unique phenotypic characters to bacteria such as resistance to antibiotics.\nStatement II: In eukaryotes, ribosomes of chloroplasts are 80S while cytoplasmic ribosomes are 70S.',
    options: [
      'Both Statement I and Statement II are correct',
      'Statement I is correct but Statement II is incorrect',
      'Statement I is incorrect but Statement II is correct',
      'Both Statement I and Statement II are incorrect',
    ],
    correct_index: 1,
    explanation:
      'NCERT Class 11 Biology Pg. 128 & 136: Chloroplast & mitochondrial ribosomes are 70S, whereas cytoplasmic ribosomes in eukaryotes are 80S.',
    ncert_ref: 'NCERT XI Bio • Ch 8 • Pg 128, 136',
    trap_alert: 'NCERT Trap: Students often swap 70S and 80S between organelle and cytoplasm!',
    hint: 'Think about the Endosymbiotic Theory — chloroplasts evolved from prokaryotic bacteria.',
  },
  {
    id: 'PHY_OPT_102',
    chapter_name: 'Wave Optics',
    subject: 'Physics',
    difficulty_level: 2,
    question_text:
      "In Young's double-slit experiment, if the separation between coherent sources is halved and the screen distance is doubled, the fringe width becomes:",
    options: ['Halved', 'Doubled', 'Four times', 'Unchanged'],
    correct_index: 2,
    explanation: 'Fringe width β = λD / d. New β′ = λ(2D) / (d/2) = 4(λD/d) = 4β.',
    ncert_ref: 'NCERT XII Phy • Ch 10 • Pg 364',
    trap_alert: 'Divide-by-half trap: Dividing denominator by 2 multiplies the result by 2!',
    hint: 'Write β = λD/d and substitute D → 2D and d → d/2.',
  },
  {
    id: 'CHEM_ORG_103',
    chapter_name: 'Aldehydes, Ketones & Carboxylic Acids',
    subject: 'Chemistry',
    difficulty_level: 4,
    question_text:
      'Which of the following compounds will NOT undergo Aldol condensation upon treatment with dilute NaOH?',
    options: ['Ethanal', 'Propanone', '2,2-Dimethylpropanal', 'Phenylacetaldehyde'],
    correct_index: 2,
    explanation:
      '2,2-Dimethylpropanal ((CH₃)₃C-CHO) has zero α-hydrogens, so it undergoes Cannizzaro reaction instead of Aldol condensation.',
    ncert_ref: 'NCERT XII Chem • Ch 12 • Pg 368',
    trap_alert: 'Check α-carbon hybridization and count α-hydrogens before marking!',
    hint: 'Count how many hydrogens are attached to the carbon directly adjacent to the -CHO group.',
  },
];

export const AdvancedPracticeEngine: React.FC<{
  onReportQuestion: (q: QuestionItem) => void;
  onAttemptComplete: (correct: number, wrong: number) => void;
}> = ({ onReportQuestion, onAttemptComplete }) => {
  const [selectedLevel, setSelectedLevel] = useState<number>(0); // 0 = All
  const [mode, setMode] = useState<'drill' | 'cbt'>('drill');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});
  const [switchCounts, setSwitchCounts] = useState<Record<string, number>>({});
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [cbtSubmitted, setCbtSubmitted] = useState(false);
  const [cbtSecondsLeft, setCbtSecondsLeft] = useState(15 * 60);

  const filteredQuestions =
    selectedLevel === 0
      ? SAMPLE_QUESTIONS
      : SAMPLE_QUESTIONS.filter((q) => q.difficulty_level === selectedLevel);

  const q = filteredQuestions[currentIndex] || SAMPLE_QUESTIONS[0];
  const chosen = selectedOptions[q.id];

  useEffect(() => {
    if (mode !== 'cbt' || cbtSubmitted) return;
    const t = setInterval(() => {
      setCbtSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [mode, cbtSubmitted]);

  const handleChooseOption = async (idx: number) => {
    if (mode === 'drill' && chosen !== undefined) return;
    if (mode === 'cbt' && cbtSubmitted) return;

    if (chosen !== undefined && chosen !== idx) {
      setSwitchCounts((prev) => ({ ...prev, [q.id]: (prev[q.id] || 0) + 1 }));
    }

    setSelectedOptions((prev) => ({ ...prev, [q.id]: idx }));

    if (mode === 'drill') {
      setShowSolution(true);
      const isRight = idx === q.correct_index;
      if (!isRight) {
        await offlineVault.recordMistake(q);
      }
      onAttemptComplete(isRight ? 1 : 0, isRight ? 0 : 1);
    }
  };

  const handleSaveToVault = async () => {
    await offlineVault.saveToStudyVault({
      id: `star_${q.id}_${Date.now()}`,
      folderName: `${q.subject} Starred MCQs`,
      itemType: 'starred_q',
      title: `${q.id}: ${q.question_text.slice(0, 45)}...`,
      content: `${q.question_text}\n\nCorrect: ${q.options[q.correct_index]}\n${q.explanation}`,
      createdAt: Date.now(),
    });
    alert('⭐ Saved to your Personal Study Vault Folder!');
  };

  const submitCbtTest = () => {
    setCbtSubmitted(true);
    let c = 0;
    let w = 0;
    for (const item of filteredQuestions) {
      if (selectedOptions[item.id] === undefined) continue;
      if (selectedOptions[item.id] === item.correct_index) c++;
      else w++;
    }
    onAttemptComplete(c, w);
  };

  return (
    <div className="p-3 space-y-3 pb-28">
      {/* MODE SWITCHER: Adaptive Drill vs 4D NTA CBT Simulator */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-xs font-black">
        <button
          onClick={() => {
            setMode('drill');
            setCbtSubmitted(false);
          }}
          className={`py-2 rounded-lg transition ${
            mode === 'drill' ? 'bg-cyan-600 text-white shadow' : 'text-slate-500'
          }`}
        >
          ⚡ 4-Level Adaptive Drill
        </button>
        <button
          onClick={() => {
            setMode('cbt');
            setSelectedOptions({});
            setCbtSubmitted(false);
          }}
          className={`py-2 rounded-lg transition ${
            mode === 'cbt' ? 'bg-rose-600 text-white shadow' : 'text-slate-500'
          }`}
        >
          🖥️ 4D NTA CBT Simulator
        </button>
      </div>

      {/* 4-LEVEL DIFFICULTY PYRAMID FILTER */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
        {[
          { lvl: 0, label: 'All Levels' },
          { lvl: 1, label: 'L1: NCERT Base' },
          { lvl: 2, label: 'L2: PYQs' },
          { lvl: 3, label: 'L3: A&R Traps' },
          { lvl: 4, label: 'L4: Rank Booster' },
        ].map((item) => (
          <button
            key={item.lvl}
            onClick={() => {
              setSelectedLevel(item.lvl);
              setCurrentIndex(0);
              setShowSolution(false);
              setShowHint(false);
            }}
            className={`px-2.5 py-1.5 rounded-lg shrink-0 border ${
              selectedLevel === item.lvl
                ? 'bg-indigo-600 border-indigo-400 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800 text-slate-500'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* LIVE OMR BUBBLE PALETTE (In CBT Mode) */}
      {mode === 'cbt' && (
        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
          <div className="flex gap-1.5 flex-wrap">
            {filteredQuestions.map((item, i) => {
              const answered = selectedOptions[item.id] !== undefined;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentIndex(i)}
                  className={`h-7 w-7 rounded-full text-xs font-black ${
                    i === currentIndex
                      ? 'ring-2 ring-cyan-400 bg-cyan-600 text-white'
                      : answered
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs font-bold text-amber-400 shrink-0">
            ⏱ {Math.floor(cbtSecondsLeft / 60)}:{String(cbtSecondsLeft % 60).padStart(2, '0')}
          </span>
        </div>
      )}

      {/* QUESTION CARD */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-500">
            {q.subject} • L{q.difficulty_level} • {q.chapter_name}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleSaveToVault}
              className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-500 text-[11px] font-bold"
            >
              ⭐ Save
            </button>
            <button
              onClick={() => onReportQuestion(q)}
              className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-400 text-[11px] font-bold"
            >
              🚩 Report
            </button>
          </div>
        </div>

        <p className="text-xs font-semibold leading-relaxed whitespace-pre-line">{q.question_text}</p>

        {/* OPTIONS */}
        <div className="space-y-2">
          {q.options.map((opt, idx) => {
            const isSelected = chosen === idx;
            const reveal = mode === 'drill' ? showSolution : cbtSubmitted;
            const isCorrect = idx === q.correct_index;

            let btnStyle = 'bg-slate-100 dark:bg-slate-800/90 border-transparent';
            if (reveal) {
              if (isCorrect) btnStyle = 'bg-emerald-600/20 border-emerald-500 text-emerald-400';
              else if (isSelected) btnStyle = 'bg-rose-600/20 border-rose-500 text-rose-400';
            } else if (isSelected) {
              btnStyle = 'bg-cyan-600/20 border-cyan-500 text-cyan-400';
            }

            return (
              <button
                key={idx}
                onClick={() => handleChooseOption(idx)}
                className={`w-full p-3 rounded-xl border text-left text-xs font-bold transition flex items-start gap-2 ${btnStyle}`}
              >
                <span className="font-black">{String.fromCharCode(65 + idx)}.</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {/* AI SOCRATIC HINT UNLOCKER */}
        {q.hint && !showSolution && !cbtSubmitted && (
          <div>
            <button
              onClick={() => setShowHint((h) => !h)}
              className="text-[11px] font-bold text-amber-400 underline"
            >
              {showHint ? 'Hide Socratic Hint' : '💡 Stuck? Unlock Step-by-Step Hint (No Spoiler)'}
            </button>
            {showHint && (
              <div className="mt-1.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                {q.hint}
              </div>
            )}
          </div>
        )}

        {/* SOLUTION, NCERT LINE TAG & TRAP ALERT */}
        {(showSolution || cbtSubmitted) && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
            {q.ncert_ref && <div className="text-[10px] font-black text-emerald-400">📖 {q.ncert_ref}</div>}
            <p className="text-slate-200 leading-relaxed">{q.explanation}</p>
            {q.trap_alert && (
              <div className="p-2 rounded-lg bg-rose-950/50 border border-rose-500/30 text-[11px] text-rose-300 font-semibold">
                ⚠️ {q.trap_alert}
              </div>
            )}
            {(switchCounts[q.id] || 0) > 0 && (
              <div className="text-[10px] text-amber-400 font-bold">
                🔄 Option-Switch Alert: You changed your answer {switchCounts[q.id]} time(s) on this question.
              </div>
            )}
          </div>
        )}

        {/* NAVIGATION BUTTONS */}
        <div className="flex items-center justify-between pt-2">
          <button
            disabled={currentIndex === 0}
            onClick={() => {
              setCurrentIndex((i) => Math.max(0, i - 1));
              setShowSolution(false);
              setShowHint(false);
            }}
            className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-bold disabled:opacity-40"
          >
            ← Prev
          </button>

          {mode === 'cbt' && !cbtSubmitted && (
            <button onClick={submitCbtTest} className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-black">
              Submit CBT Test
            </button>
          )}

          <button
            disabled={currentIndex >= filteredQuestions.length - 1}
            onClick={() => {
              setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
              setShowSolution(false);
              setShowHint(false);
            }}
            className="px-3 py-2 rounded-xl bg-cyan-600 text-xs font-bold disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
};
