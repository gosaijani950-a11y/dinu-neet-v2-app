import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const SHIELD_TIERS = [
  { name: 'Bronze', icon: '🟤', minPts: 0, minAcc: 0, protectors: 2 },
  { name: 'Silver', icon: '⚪', minPts: 500, minAcc: 65, protectors: 3 },
  { name: 'Gold', icon: '🟡', minPts: 1500, minAcc: 72, protectors: 4 },
  { name: 'Platinum', icon: '🔵', minPts: 3500, minAcc: 78, protectors: 5 },
  { name: 'Diamond', icon: '💎', minPts: 7000, minAcc: 84, protectors: 6 },
  { name: 'AIIMS Elite', icon: '👑', minPts: 12000, minAcc: 90, protectors: 8 },
];

export const ArenaShieldLeaderboard: React.FC<{ currentUser: any; onStartBattle: () => void }> = ({
  currentUser,
  onStartBattle,
}) => {
  const [boardType, setBoardType] = useState<'solo' | 'group'>('solo');
  const [timeMode, setTimeMode] = useState<'weekly' | 'custom'>('weekly');

  // Strict 30-Day Boundary for Custom Date & Time Picker
  const nowISO = new Date().toISOString().slice(0, 16);
  const thirtyDaysAgoISO = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const sevenDaysAgoISO = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);

  const [startDateTime, setStartDateTime] = useState(sevenDaysAgoISO);
  const [endDateTime, setEndDateTime] = useState(nowISO);
  const [rankings, setRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLeaderboard = async () => {
    setLoading(true);
    const fromTime = timeMode === 'weekly' ? sevenDaysAgoISO : startDateTime;
    const toTime = timeMode === 'weekly' ? nowISO : endDateTime;

    const { data: logs } = await supabase
      .from('quiz_activity_logs')
      .select('user_id, group_id, correct_count, wrong_count, score_delta, students(username, name, shield_tier), study_groups(group_name)')
      .gte('created_at', new Date(fromTime).toISOString())
      .lte('created_at', new Date(toTime).toISOString());

    if (logs) {
      const map = new Map<string, any>();
      for (const row of logs) {
        const key = boardType === 'solo' ? row.user_id : row.group_id || 'solo_' + row.user_id;
        const label =
          boardType === 'solo'
            ? `@${row.students?.username || 'student'}`
            : row.study_groups?.group_name || `@${row.students?.username} (Solo)`;

        const prev = map.get(key) || {
          id: key,
          label,
          shield: row.students?.shield_tier || 'Bronze',
          correct: 0,
          wrong: 0,
          score: 0,
        };
        prev.correct += row.correct_count;
        prev.wrong += row.wrong_count;
        prev.score += row.score_delta;
        map.set(key, prev);
      }

      const sorted = Array.from(map.values())
        .map((item) => {
          const total = item.correct + item.wrong;
          const accuracy = total > 0 ? Math.round((item.correct / total) * 100) : 0;
          return { ...item, accuracy };
        })
        .sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);

      setRankings(sorted);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [boardType, timeMode, startDateTime, endDateTime]);

  const activeShieldObj = SHIELD_TIERS.find((s) => s.name === (currentUser?.shield_tier || 'Bronze')) || SHIELD_TIERS[0];

  return (
    <div className="space-y-4 pb-24 px-3 pt-3">
      {/* 1. SHIELD TIER & MONTHLY PROTECTOR CARD */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/40 border border-amber-500/30 p-3.5 shadow-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black uppercase tracking-wider text-amber-400">
            🛡️ Shield League & Protectors
          </span>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
            {currentUser?.shield_protectors_left ?? activeShieldObj.protectors}/{activeShieldObj.protectors} Protectors Left
          </span>
        </div>

        <div className="grid grid-cols-6 gap-1.5 my-2.5">
          {SHIELD_TIERS.map((tier) => {
            const isCurrent = tier.name === activeShieldObj.name;
            return (
              <div
                key={tier.name}
                className={`flex flex-col items-center p-1.5 rounded-xl border text-center transition ${
                  isCurrent
                    ? 'bg-amber-500/20 border-amber-400 scale-105 shadow-md shadow-amber-500/20'
                    : 'bg-slate-800/60 border-slate-700/60 opacity-70'
                }`}
              >
                <span className="text-base">{tier.icon}</span>
                <span className="text-[9px] font-extrabold text-white mt-0.5 truncate w-full">{tier.name}</span>
                <span className="text-[8px] text-amber-300 font-bold">{tier.protectors}🛡️/mo</span>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-300">
          Higher accuracy unlocks higher Shields & more monthly Protectors to prevent demotion.
        </p>
      </div>

      {/* 2. SOLO VS GROUP SQUAD TOGGLE */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-slate-800">
        <button
          onClick={() => setBoardType('solo')}
          className={`py-2 rounded-lg text-xs font-black transition ${
            boardType === 'solo' ? 'bg-cyan-600 text-white shadow' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          👤 Solo Leaderboard
        </button>
        <button
          onClick={() => setBoardType('group')}
          className={`py-2 rounded-lg text-xs font-black transition ${
            boardType === 'group' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          👥 Group / Squad
        </button>
      </div>

      {/* 3. WEEKLY VS CUSTOM DATE-TIME FILTER (MAX 30 DAYS) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
        <div className="flex gap-2">
          <button
            onClick={() => setTimeMode('weekly')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
              timeMode === 'weekly'
                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-500'
                : 'border-slate-700 text-slate-400'
            }`}
          >
            📅 Weekly League
          </button>
          <button
            onClick={() => setTimeMode('custom')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
              timeMode === 'custom'
                ? 'bg-purple-600/20 border-purple-500 text-purple-400'
                : 'border-slate-700 text-slate-400'
            }`}
          >
            ⏱️ Custom Date & Time (30d)
          </button>
        </div>

        {timeMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1">From (Max 30d ago)</label>
              <input
                type="datetime-local"
                min={thirtyDaysAgoISO}
                max={endDateTime}
                value={startDateTime}
                onChange={(e) => setStartDateTime(e.target.value)}
                className="w-full text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1">To (Date & Time)</label>
              <input
                type="datetime-local"
                min={startDateTime}
                max={nowISO}
                value={endDateTime}
                onChange={(e) => setEndDateTime(e.target.value)}
                className="w-full text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. LIVE RANKINGS LIST */}
      <div className="space-y-2">
        {loading ? (
          <div className="text-center py-6 text-xs text-slate-400">Calculating Live Accuracy Ranks...</div>
        ) : rankings.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400 bg-slate-900/50 rounded-xl border border-slate-800">
            No quiz attempts found in this time range. Be #1!
          </div>
        ) : (
          rankings.map((row, idx) => (
            <div
              key={row.id}
              className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <div className="flex items-center gap-2.5">
                <span className="h-7 w-7 rounded-lg bg-slate-800 text-amber-400 font-black text-xs flex items-center justify-center">
                  #{idx + 1}
                </span>
                <div>
                  <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    {row.label}
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-400">
                      {row.shield}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-500 font-bold">
                    Accuracy: {row.accuracy}% ({row.correct}✓ / {row.wrong}✗)
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-black text-cyan-400">{row.score} pts</div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 5. 1V1 LIVE BATTLE & SUNDAY MEGA CBT */}
      <button
        onClick={onStartBattle}
        className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-indigo-600 text-white font-black text-xs shadow-lg active:scale-95 transition"
      >
        ⚔️ Start 1v1 Live Quiz Duel / Sunday All-India CBT
      </button>
    </div>
  );
};
