// src/services/syncOrchestrator.ts
// Unified Sync Orchestrator for Cloudflare D1 Chapters & Offline Attempt Outbox

import { offlineVault, PendingSyncAttempt } from './offlineVaultDB';

export interface SyncCycleSummary {
  isOnline: boolean;
  updatedChaptersCount: number;
  flushedAttemptsCount: number;
  remainingOutboxCount: number;
  syncedAt: number;
}

export async function runFullSyncCycle(params: {
  workerUrl?: string;
  pushAttemptFn: (item: PendingSyncAttempt) => Promise<boolean>;
}): Promise<SyncCycleSummary> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : false;
  let updatedChaptersCount = 0;
  let flushedAttemptsCount = 0;

  if (isOnline) {
    if (params.workerUrl) {
      updatedChaptersCount = await offlineVault.syncChaptersFromWorker(params.workerUrl);
    }

    await offlineVault.flushSyncOutbox(async (attempt) => {
      const ok = await params.pushAttemptFn(attempt);
      if (ok) flushedAttemptsCount += 1;
      return ok;
    });
  }

  const cachedChapters = await offlineVault.getAllCachedChapters();
  const remainingOutboxCount = isOnline ? 0 : cachedChapters.length;

  return {
    isOnline,
    updatedChaptersCount,
    flushedAttemptsCount,
    remainingOutboxCount,
    syncedAt: Date.now(),
  };
}
