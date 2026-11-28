// src/services/offlineVaultDB.ts
// Ultra-Advanced Offline IndexedDB & Cloudflare Delta-Sync Engine for DINU NEET 2027 V2

const DB_NAME = 'DINU_NEET_V2_VAULT';
const DB_VERSION = 2;

export interface CachedChapter {
  chapter_id: string;
  subject: string;
  chapter_name: string;
  version: number;
  questions: any[];
  updatedAt: number;
}

export interface StudyFolderItem {
  id: string;
  folderName: string;
  itemType: 'youtube' | 'pdf' | 'note' | 'starred_q' | 'saved_q' | 'ai_answer';
  title: string;
  content: string;
  createdAt: number;
}

export interface PendingSyncAttempt {
  id: string;
  userId: string;
  groupId?: string | null;
  correctCount: number;
  wrongCount: number;
  scoreDelta: number;
  mistakeQuestionIds: string[];
  createdAt: string;
}

class OfflineVaultEngine {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('chapters')) {
          db.createObjectStore('chapters', { keyPath: 'chapter_id' });
        }
        if (!db.objectStoreNames.contains('study_vault')) {
          db.createObjectStore('study_vault', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('secret_chat_archive')) {
          db.createObjectStore('secret_chat_archive', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('sync_outbox')) {
          db.createObjectStore('sync_outbox', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('mistake_notebook')) {
          db.createObjectStore('mistake_notebook', { keyPath: 'question_id' });
        }
        if (!db.objectStoreNames.contains('hidden_xyz_vault')) {
          db.createObjectStore('hidden_xyz_vault', { keyPath: 'id' });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    return this.dbPromise;
  }

  // 1. Save / Read Chapters for 0ms Offline Quiz
  async saveChapter(chapter: CachedChapter): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('chapters', 'readwrite');
      tx.objectStore('chapters').put(chapter);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getChapter(chapterId: string): Promise<CachedChapter | undefined> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('chapters', 'readonly');
      const req = tx.objectStore('chapters').get(chapterId);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getAllCachedChapters(): Promise<CachedChapter[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('chapters', 'readonly');
      const req = tx.objectStore('chapters').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  // 2. Cloudflare D1 Delta-Sync (Downloads ONLY updated chapters)
  async syncChaptersFromWorker(workerBaseUrl: string): Promise<number> {
    if (!navigator.onLine || !workerBaseUrl) return 0;
    try {
      const manifestRes = await fetch(`${workerBaseUrl}/api/manifest`);
      const manifestJson = await manifestRes.json();
      if (!manifestJson?.ok || !Array.isArray(manifestJson.chapters)) return 0;

      const localChapters = await this.getAllCachedChapters();
      const localMap = new Map(localChapters.map((c) => [c.chapter_id, c.version]));
      let updatedCount = 0;

      for (const remote of manifestJson.chapters) {
        const localVer = localMap.get(remote.chapter_id) || 0;
        if (remote.version > localVer) {
          const qRes = await fetch(`${workerBaseUrl}/api/questions?chapter_id=${encodeURIComponent(remote.chapter_id)}`);
          const qJson = await qRes.json();
          if (qJson?.ok && Array.isArray(qJson.questions)) {
            await this.saveChapter({
              chapter_id: remote.chapter_id,
              subject: remote.subject,
              chapter_name: remote.chapter_name,
              version: remote.version,
              questions: qJson.questions,
              updatedAt: Date.now(),
            });
            updatedCount++;
          }
        }
      }
      return updatedCount;
    } catch {
      return 0;
    }
  }

  // 3. Personal Study Vault Folders & Floating DINU AI Answers (0 KB Server Load)
  async saveToStudyVault(item: StudyFolderItem): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('study_vault', 'readwrite');
      tx.objectStore('study_vault').put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getStudyVaultItems(): Promise<StudyFolderItem[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('study_vault', 'readonly');
      const req = tx.objectStore('study_vault').getAll();
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => b.createdAt - a.createdAt));
      req.onerror = () => reject(req.error);
    });
  }

  async deleteStudyVaultItem(id: string): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('study_vault', 'readwrite');
      tx.objectStore('study_vault').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // 4. Local Secret Chat Archive (Preserves older than 150 server messages on phone)
  async archiveSecretMessages(messages: any[]): Promise<void> {
    if (!messages.length) return;
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('secret_chat_archive', 'readwrite');
      const store = tx.objectStore('secret_chat_archive');
      for (const msg of messages) {
        if (!msg.expires_at) {
          store.put(msg);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // 5. Smart Mistake Notebook (3-7-21 Day Ebbinghaus Spaced Repetition)
  async recordMistake(question: any): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mistake_notebook', 'readwrite');
      const store = tx.objectStore('mistake_notebook');
      const nextReviewAt = Date.now() + 3 * 24 * 60 * 60 * 1000;
      store.put({
        ...question,
        question_id: question.id,
        stage: 1,
        nextReviewAt,
        savedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async advanceMistakeStage(questionId: string, currentStage: number): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mistake_notebook', 'readwrite');
      const store = tx.objectStore('mistake_notebook');
      if (currentStage >= 3) {
        store.delete(questionId); // Mastered after 3-7-21 days!
      } else {
        const days = currentStage === 1 ? 7 : 21;
        const req = store.get(questionId);
        req.onsuccess = () => {
          if (req.result) {
            store.put({
              ...req.result,
              stage: currentStage + 1,
              nextReviewAt: Date.now() + days * 24 * 60 * 60 * 1000,
            });
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getDueMistakes(): Promise<any[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mistake_notebook', 'readonly');
      const req = tx.objectStore('mistake_notebook').getAll();
      req.onsuccess = () => {
        const all = req.result || [];
        resolve(all.filter((m) => m.nextReviewAt <= Date.now()));
      };
      req.onerror = () => reject(req.error);
    });
  }

  // 6. Offline Quiz Sync Outbox (Auto-flushes when internet returns)
  async queueOfflineAttempt(attempt: PendingSyncAttempt): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('sync_outbox', 'readwrite');
      tx.objectStore('sync_outbox').put(attempt);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async flushSyncOutbox(syncFn: (item: PendingSyncAttempt) => Promise<boolean>): Promise<void> {
    if (!navigator.onLine) return;
    const db = await this.openDB();
    const items: PendingSyncAttempt[] = await new Promise((resolve, reject) => {
      const tx = db.transaction('sync_outbox', 'readonly');
      const req = tx.objectStore('sync_outbox').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });

    for (const item of items) {
      const ok = await syncFn(item);
      if (ok) {
        const delTx = db.transaction('sync_outbox', 'readwrite');
        delTx.objectStore('sync_outbox').delete(item.id);
      }
    }
  }
}

export const offlineVault = new OfflineVaultEngine();
