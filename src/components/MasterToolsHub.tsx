// src/components/MasterToolsHub.tsx
import React, { useState, useEffect } from 'react';
import { offlineVault } from '../services/offlineVaultDB';

export const MasterToolsHub: React.FC<{
  currentUser: any;
  onOpenAdmin: () => void;
  onLogout: () => void;
}> = ({ currentUser, onOpenAdmin, onLogout }) => {
  const [dueMistakes, setDueMistakes] = useState<any[]>([]);
  const [ytUrl, setYtUrl] = useState('');
  const [ytQuizOutput, setYtQuizOutput] = useState('');
  const [loadingYt, setLoadingYt] = useState(false);

  useEffect(() => {
    offlineVault.getDueMistakes().then(setDueMistakes);
  }, []);

  const generateYoutubeQuiz = async () => {
    if (!ytUrl.trim()) return;
    setLoadingYt(true);
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Create 3 high-yield NEET 2027 MCQs with NCERT line citations and short revision notes based on this YouTube lecture link/topic: ${ytUrl}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || 'Could not generate quiz.';
      setYtQuizOutput(text);
      await offlineVault.saveToStudyVault({
        id: `yt_${Date.now()}`,
        folderName: 'YouTube AI Notes',
        itemType: 'youtube',
        title: ytUrl,
        content: text,
        createdAt: Date.now(),
      });
    } finally {
      setLoadingYt(false);
    }
  };

  return (
    <div className="p-3 space-y-4 pb-28 text-xs">
      {/* 1. SMART MISTAKE NOTEBOOK (3-7-21 DAY EBBINGHAUS ENGINE) */}
      <div className="p-3.5 rounded-2xl bg-slate-900 border border-rose-500/30 space-y-2">
        <div className="flex justify-between items-center font-black text-rose-400">
          <span>📓 Smart Mistake Notebook (3-7-21d)</span>
          <span>{dueMistakes.length} Due Today</span>
        </div>
        {dueMistakes.length === 0 ? (
          <p className="text-slate-400 text-[11px]">
            Zero pending mistakes! Any question you get wrong in Practice auto-appears here for 3/7/21-day spaced revision.
          </p>
        ) : (
          dueMistakes.map((m) => (
            <div key={m.question_id} className="p-2 rounded-lg bg-slate-800 text-[11px]">
              <b>{m.question_id}:</b> {m.question_text}
            </div>
          ))
        )}
      </div>

      {/* 2. YOUTUBE LECTURE LINK -> AI QUIZ & REVISION NOTES */}
      <div className="p-3.5 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-2">
        <div className="font-black text-cyan-400">🎬 YouTube Lecture → AI Quiz & Notes</div>
        <div className="flex gap-2">
          <input
            value={ytUrl}
            onChange={(e) => setYtUrl(e.target.value)}
            placeholder="Paste YouTube lecture link or topic..."
            className="flex-1 bg-slate-800 rounded-xl px-3 py-2 outline-none"
          />
          <button
            onClick={generateYoutubeQuiz}
            disabled={loadingYt}
            className="px-3 py-2 rounded-xl bg-cyan-600 font-black"
          >
            {loadingYt ? '...' : 'Generate'}
          </button>
        </div>
        {ytQuizOutput && (
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 whitespace-pre-wrap text-[11px] max-h-48 overflow-y-auto">
            {ytQuizOutput}
          </div>
        )}
      </div>

      {/* 3. ADMIN & ACCOUNT CONTROLS */}
      <button
        onClick={onOpenAdmin}
        className="w-full py-3 rounded-xl bg-amber-600 text-white font-black shadow"
      >
        🛡️ Open Master Admin Panel (Or Triple-Tap &quot;DINU&quot;)
      </button>

      <button
        onClick={onLogout}
        className="w-full py-3 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30 font-bold"
      >
        Logout (@{currentUser.username})
      </button>
    </div>
  );
};
