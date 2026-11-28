// src/components/ExamTimerAndWorkPlanner.tsx
// Focused Study Sprint, Revision Block & CBT Countdown Timer Controller

import React, { useState, useEffect } from 'react';

export type TimerSessionType = 'Deep Sprint' | 'NCERT Revision' | 'CBT Mock Block';

const PRESET_MINUTES: Record<TimerSessionType, number> = {
  'Deep Sprint': 45,
  'NCERT Revision': 25,
  'CBT Mock Block': 180,
};

export const ExamTimerAndWorkPlanner: React.FC<{
  onSessionComplete?: (sessionType: TimerSessionType, minutesCompleted: number) => void;
}> = ({ onSessionComplete }) => {
  const [sessionType, setSessionType] = useState<TimerSessionType>('Deep Sprint');
  const [customMinutes, setCustomMinutes] = useState<number>(PRESET_MINUTES['Deep Sprint']);
  const [secondsLeft, setSecondsLeft] = useState<number>(PRESET_MINUTES['Deep Sprint'] * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [completedBlocks, setCompletedBlocks] = useState<number>(0);
  const [totalFocusedMinutes, setTotalFocusedMinutes] = useState<number>(0);
  const [goalNote, setGoalNote] = useState<string>('Complete 50 MCQs + Review Mistake Notebook');

  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          const finishedMin = Math.max(1, customMinutes);
          setCompletedBlocks((b) => b + 1);
          setTotalFocusedMinutes((m) => m + finishedMin);
          if (onSessionComplete) {
            onSessionComplete(sessionType, finishedMin);
          }
          return customMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning, customMinutes, sessionType, onSessionComplete]);

  const selectSessionType = (nextType: TimerSessionType) => {
    setIsRunning(false);
    setSessionType(nextType);
    const mins = PRESET_MINUTES[nextType];
    setCustomMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const applyCustomMinutes = (mins: number) => {
    const safeMins = Math.max(1, Math.min(300, mins || 1));
    setIsRunning(false);
    setCustomMinutes(safeMins);
    setSecondsLeft(safeMins * 60);
  };

  const handleCompleteNow = () => {
    setIsRunning(false);
    const elapsedMins = Math.max(1, Math.round((customMinutes * 60 - secondsLeft) / 60) || customMinutes);
    setCompletedBlocks((b) => b + 1);
    setTotalFocusedMinutes((m) => m + elapsedMins);
    setSecondsLeft(customMinutes * 60);
    if (onSessionComplete) {
      onSessionComplete(sessionType, elapsedMins);
    }
  };

  const hrs = Math.floor(secondsLeft / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;
  const formattedClock =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="p-3 space-y-3 pb-28 text-xs">
      <div className="rounded-2xl bg-slate-900 border border-indigo-500/30 p-4 space-y-3 shadow-lg">
        <div className="flex items-center justify-between">
          <span className="font-black text-indigo-400">⏱️ Work & Exam Timer Planner</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-bold">
            {completedBlocks} Blocks • {totalFocusedMinutes}m Focus
          </span>
        </div>

        {/* SESSION TYPE SELECTOR */}
        <div className="grid grid-cols-3 gap-1.5">
          {(['Deep Sprint', 'NCERT Revision', 'CBT Mock Block'] as TimerSessionType[]).map((type) => (
            <button
              key={type}
              onClick={() => selectSessionType(type)}
              className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition ${
                sessionType === type
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* DIGITAL COUNTDOWN READOUT */}
        <div className="py-5 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{sessionType}</div>
          <div className="font-mono text-3xl font-black text-emerald-400 tracking-wider">{formattedClock}</div>
          <div className="text-[11px] text-amber-300 font-semibold px-3 truncate">{goalNote || 'Focused Study Block'}</div>
        </div>

        {/* TARGET GOAL & CUSTOM DURATION */}
        <div className="grid grid-cols-3 gap-2">
          <input
            value={goalNote}
            onChange={(e) => setGoalNote(e.target.value)}
            placeholder="Target for this block..."
            className="col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none"
          />
          <input
            type="number"
            min={1}
            max={300}
            value={customMinutes}
            onChange={(e) => applyCustomMinutes(Number(e.target.value))}
            aria-label="Minutes"
            className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-center font-bold text-cyan-300 outline-none"
          />
        </div>

        {/* CONTROLS */}
        <div className="grid grid-cols-3 gap-2 pt-1 font-black">
          <button
            onClick={() => setIsRunning((r) => !r)}
            className={`py-2.5 rounded-xl text-white ${
              isRunning ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {isRunning ? '⏸ Pause' : '▶ Start'}
          </button>
          <button
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(customMinutes * 60);
            }}
            className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            ↺ Reset
          </button>
          <button
            onClick={handleCompleteNow}
            className="py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            ✓ Log Block
          </button>
        </div>
      </div>
    </div>
  );
};
