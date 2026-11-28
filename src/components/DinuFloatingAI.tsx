import React, { useState } from 'react';
import { offlineVault } from '../services/offlineVaultDB';

export const DinuFloatingAI: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [fileData, setFileData] = useState<{ mimeType: string; base64: string; name: string } | null>(null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result).split(',')[1];
      setFileData({ mimeType: file.type, base64, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const askDinuAI = async () => {
    if (!prompt.trim() && !fileData) return;
    setLoading(true);
    setAnswer('');

    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      const parts: any[] = [
        {
          text:
            `You are DINU AI, an ultra-advanced NEET 2027 mentor. Give a complete, unrestricted, step-by-step full explanation with NCERT references and memory tricks. Never truncate your answer.\n\nStudent Doubt: ` +
            prompt,
        },
      ];

      if (fileData) {
        parts.push({ inline_data: { mime_type: fileData.mimeType, data: fileData.base64 } });
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts }] }),
        }
      );

      const json = await res.json();
      const fullReply = json?.candidates?.[0]?.content?.parts?.[0]?.text || 'Unable to generate answer.';
      setAnswer(fullReply);

      // Save strictly to Phone Local IndexedDB (0 KB stored on Cloud/Supabase)
      await offlineVault.saveToStudyVault({
        id: `ai_${Date.now()}`,
        folderName: 'DINU AI Saved Answers',
        itemType: 'ai_answer',
        title: prompt.slice(0, 50) || fileData?.name || 'AI Doubt Solution',
        content: fullReply,
        createdAt: Date.now(),
      });
    } catch (err: any) {
      setAnswer('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* FLOATING DINU AI BUTTON */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-40 h-12 px-4 rounded-full bg-gradient-to-tr from-purple-600 via-indigo-600 to-cyan-500 text-white font-black text-xs shadow-xl shadow-purple-600/40 flex items-center gap-1.5 active:scale-90 transition"
      >
        ✨ DINU AI
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-slate-950 border-t border-slate-800 rounded-t-3xl max-h-[88vh] flex flex-col p-4 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-black text-cyan-400">✨ DINU AI (Unlimited Full Solver)</h3>
                <p className="text-[10px] text-slate-400">Photo • Video • Voice • PDF → Auto-Saved to Phone Vault</p>
              </div>
              <button onClick={() => setOpen(false)} className="px-3 py-1 rounded-lg bg-slate-800 text-xs font-bold">
                ✕ Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto my-3 space-y-3">
              {answer ? (
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs leading-relaxed whitespace-pre-wrap">
                  {answer}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-slate-400">
                  Attach any Photo, PDF, Audio, or Video and ask any NEET doubt without word limits!
                </div>
              )}
            </div>

            {fileData && (
              <div className="text-[11px] text-emerald-400 mb-2 flex items-center justify-between bg-emerald-950/40 px-3 py-1.5 rounded-lg">
                <span>📎 Attached: {fileData.name}</span>
                <button onClick={() => setFileData(null)} className="text-rose-400 font-bold">
                  Remove
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <label className="px-3 py-2.5 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer">
                📎 File
                <input
                  type="file"
                  accept="image/*,video/*,audio/*,application/pdf"
                  onChange={handleFileAttach}
                  className="hidden"
                />
              </label>
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask anything in Hindi or English..."
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs outline-none"
              />
              <button
                onClick={askDinuAI}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl bg-cyan-600 font-black text-xs disabled:opacity-50"
              >
                {loading ? 'Solving...' : 'Ask'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
