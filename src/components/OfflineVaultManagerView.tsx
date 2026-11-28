// src/components/OfflineVaultManagerView.tsx
// Offline IndexedDB Vault, 3-7-21d Mistake Queue & Delta-Sync Control Panel

import React, { useState, useEffect } from 'react';
import { offlineVault, CachedChapter, StudyFolderItem } from '../services/offlineVaultDB';
import { prioritizeMistakeQueue, MistakeReviewItem } from '../services/neetRankTelemetry';
import { runFullSyncCycle, SyncCycleSummary } from '../services/syncOrchestrator';

export const OfflineVaultManagerView: React.FC = () => {
  const [cachedChapters, setCachedChapters] = useState<CachedChapter[]>([]);
  const [dueMistakes, setDueMistakes] = useState<MistakeReviewItem[]>([]);
  const [vaultItems, setVaultItems] = useState<StudyFolderItem[]>([]);
  const [syncSummary, setSyncSummary] = useState<SyncCycleSummary | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshVaultData = async () => {
    const [chapters, mistakes, items] = await Promise.all([
      offlineVault.getAllCachedChapters(),
      offlineVault.getDueMistakes(),
      offlineVault.getStudyVaultItems(),
    ]);
    setCachedChapters(chapters);
    setDueMistakes(prioritizeMistakeQueue(mistakes));
    setVaultItems(items);
  };

  useEffect(() => {
    refreshVaultData();
  }, []);

  const handleTriggerSync = async () => {
    setIsSyncing(true);
    try {
      const summary = await runFullSyncCycle({
        workerUrl: import.meta.env.VITE_CLOUDFLARE_WORKER_URL,
        pushAttemptFn: async () => true,
      });
      setSyncSummary(summary);
      await refreshVaultData();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAdvanceMistake = async (item: MistakeReviewItem) => {
    const stage = item.stage ?? 1;
    await offlineVault.advanceMistakeStage(item.question_id, stage);
    await refreshVaultData();
  };

  return (
    <div className="p-3 space-y-4 pb-28 text-xs">
      {/* 1. SYNC ORCHESTRATOR CARD */}
      <div className="rounded-2xl bg-slate-900 border border-cyan-500/30 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-black text-cyan-400">⚡ Offline Vault & Delta-Sync Engine</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
            {typeof navigator !== 'undefined' && navigator.onLine ? '🟢 Online' : '🔴 Offline Mode'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
            <div className="text-base font-black text-white">{cachedChapters.length}</div>
            <div className="text-[10px] text-slate-400">Cached Chapters</div>
          </div>
          <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
            <div className="text-base font-black text-rose-400">{dueMistakes.length}</div>
            <div className="text-[10px] text-slate-400">Due Mistakes</div>
          </div>
          <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
            <div className="text-base font-black text-amber-300">{vaultItems.length}</div>
            <div className="text-[10px] text-slate-400">Vault Notes</div>
          </div>
        </div>

        <button
          onClick={handleTriggerSync}
          disabled={isSyncing}
          className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs disabled:opacity-50"
        >
          {isSyncing ? 'Syncing with Cloudflare D1...' : '↻ Run Delta-Sync & Flush Queue'}
        </button>

        {syncSummary && (
          <div className="text-[10px] text-emerald-300 bg-emerald-950/40 border border-emerald-500/25 rounded-xl p-2">
            Synced: +{syncSummary.updatedChaptersCount} updated chapter(s) • Flushed {syncSummary.flushedAttemptsCount}{' '}
            queued item(s).
          </div>
        )}
      </div>

      {/* 2. PRIORITIZED 3-7-21 DAY MISTAKE NOTEBOOK QUEUE */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
        <div className="font-black text-rose-400">🧠 Prioritized Mistake Notebook (3-7-21d)</div>
        {dueMistakes.length === 0 ? (
          <p className="text-[11px] text-slate-400">
            No due mistakes right now. Wrong answers from practice automatically schedule into 3d → 7d → 21d review.
          </p>
        ) : (
          <div className="space-y-2">
            {dueMistakes.map((m) => (
              <div
                key={m.question_id}
                className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{m.question_text || m.question_id}</div>
                  <div className="text-[10px] text-amber-300">
                    Stage {m.stage ?? 1}/3 • {m.chapter_name || 'NEET Chapter'}
                  </div>
                </div>
                <button
                  onClick={() => handleAdvanceMistake(m)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[10px] shrink-0"
                >
                  Reviewed ✓
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
