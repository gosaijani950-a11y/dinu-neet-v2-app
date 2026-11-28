import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const AdminCommandCenterV2: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<'users' | 'emergency' | 'lock' | 'reports'>('emergency');
  const [users, setUsers] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [lockConfig, setLockConfig] = useState<any>({ is_locked: false, target_audience: 'all' });
  const [newKey, setNewKey] = useState('');
  const [keyType, setKeyType] = useState<'public' | 'limited'>('limited');
  const [maxUses, setMaxUses] = useState(1);

  const loadAll = async () => {
    const [uRes, tRes, rRes, lRes] = await Promise.all([
      supabase.from('students').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('emergency_tickets').select('*').order('created_at', { ascending: false }),
      supabase.from('question_reports').select('*').eq('status', 'open').order('created_at', { ascending: false }),
      supabase.from('app_lock_config').select('*').eq('id', 1).single(),
    ]);
    if (uRes.data) setUsers(uRes.data);
    if (tRes.data) setTickets(tRes.data);
    if (rRes.data) setReports(rRes.data);
    if (lRes.data) setLockConfig(lRes.data);
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Edit User's Security or Secret Code directly
  const handleEditUserCodes = async (user: any) => {
    const newSec = prompt(`Edit Security Code for @${user.username}:`, user.security_code);
    if (!newSec) return;
    const newSecret = prompt(`Edit Secret Code for @${user.username}:`, user.secret_code);
    if (!newSecret) return;

    await supabase
      .from('students')
      .update({ security_code: newSec.trim(), secret_code: newSecret.trim() })
      .eq('id', user.id);
    alert('Codes updated & synced!');
    loadAll();
  };

  // Delete Resolved Emergency Ticket (Saves Storage)
  const deleteEmergencyTicket = async (id: string) => {
    await supabase.from('emergency_tickets').delete().eq('id', id);
    setTickets((prev) => prev.filter((t) => t.id !== id));
  };

  // Toggle Real-Time App Lock
  const updateAppLock = async (isLocked: boolean, audience: string) => {
    await supabase
      .from('app_lock_config')
      .update({ is_locked: isLocked, target_audience: audience, updated_at: new Date().toISOString() })
      .eq('id', 1);
    setLockConfig({ ...lockConfig, is_locked: isLocked, target_audience: audience });
  };

  // Generate 5-11 char Smart Access Key
  const generateAccessKey = async () => {
    if (newKey.length < 5 || newKey.length > 11) {
      alert('Key must be between 5 and 11 characters!');
      return;
    }
    await supabase.from('app_access_keys').insert({
      key_code: newKey.trim(),
      key_type: keyType,
      max_uses: keyType === 'limited' ? maxUses : null,
    });
    alert(`Access Key "${newKey}" created!`);
    setNewKey('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <h2 className="text-sm font-black text-amber-400">🛡️ DINU MASTER ADMIN V2</h2>
        <button onClick={onClose} className="px-3 py-1 rounded-lg bg-rose-600 text-xs font-bold">
          Close
        </button>
      </div>

      {/* ADMIN TABS */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-slate-900/60 border-b border-slate-800 text-[11px] font-bold">
        <button
          onClick={() => setTab('emergency')}
          className={`py-2 rounded-lg ${tab === 'emergency' ? 'bg-rose-600 text-white' : 'bg-slate-800'}`}
        >
          🚨 Emergency ({tickets.length})
        </button>
        <button
          onClick={() => setTab('users')}
          className={`py-2 rounded-lg ${tab === 'users' ? 'bg-cyan-600 text-white' : 'bg-slate-800'}`}
        >
          👥 Users ({users.length})
        </button>
        <button
          onClick={() => setTab('lock')}
          className={`py-2 rounded-lg ${tab === 'lock' ? 'bg-amber-600 text-white' : 'bg-slate-800'}`}
        >
          🔒 Lock & Keys
        </button>
        <button
          onClick={() => setTab('reports')}
          className={`py-2 rounded-lg ${tab === 'reports' ? 'bg-emerald-600 text-white' : 'bg-slate-800'}`}
        >
          🚩 Reports ({reports.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* 1. EMERGENCY BOX (Full User Kundli + 1-Click Delete) */}
        {tab === 'emergency' &&
          (tickets.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-10">No pending emergency recovery tickets.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="p-3 rounded-2xl bg-rose-950/30 border border-rose-500/40 space-y-1.5 text-xs">
                <div className="flex justify-between font-black text-rose-300">
                  <span>
                    {t.full_name} (@{t.username})
                  </span>
                  <span>
                    🔥 {t.streak_days}d • 🛡️ {t.shield_tier}
                  </span>
                </div>
                <div className="text-slate-300">📱 Mobile: {t.mobile}</div>
                <div className="bg-black/40 p-2 rounded-lg font-mono text-[11px] text-amber-300">
                  Security Code: <b>{t.security_code}</b> | Secret Code: <b>{t.secret_code}</b>
                </div>
                <div className="flex gap-2 pt-1">
                  <a
                    href={`https://wa.me/${t.mobile.replace(/\D/g, '')}?text=${encodeURIComponent(
                      `DINU NEET Account Recovery:\nUsername: @${t.username}\nSecurity Code: ${t.security_code}\nSecret Code: ${t.secret_code}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 text-center py-1.5 rounded-lg bg-emerald-600 font-bold"
                  >
                    📲 Send on WhatsApp
                  </a>
                  <button
                    onClick={() => deleteEmergencyTicket(t.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-rose-400 font-bold"
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            ))
          ))}

        {/* 2. REGISTERED USERS & CODE EDITOR */}
        {tab === 'users' &&
          users.map((u) => (
            <div key={u.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
              <div className="flex justify-between font-black">
                <span>
                  {u.name} (@{u.username})
                </span>
                <span className="text-amber-400">
                  {u.shield_tier} ({u.shield_protectors_left}🛡️)
                </span>
              </div>
              <div className="text-slate-400">
                📱 {u.mobile} • Sec: <b className="text-white">{u.security_code}</b> • Secret:{' '}
                <b className="text-white">{u.secret_code}</b>
              </div>
              <button
                onClick={() => handleEditUserCodes(u)}
                className="mt-1 px-2.5 py-1 rounded bg-indigo-600 text-[11px] font-bold"
              >
                ✏️ Edit Codes
              </button>
            </div>
          ))}

        {/* 3. REAL-TIME APP LOCK & SMART ACCESS KEYS */}
        {tab === 'lock' && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="font-black text-amber-400">Real-Time App Lock Control</div>
              <div className="flex gap-2">
                <button
                  onClick={() => updateAppLock(!lockConfig.is_locked, lockConfig.target_audience)}
                  className={`flex-1 py-2 rounded-xl font-black ${
                    lockConfig.is_locked ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                >
                  {lockConfig.is_locked ? '🔒 LOCKED (Tap to Unlock)' : '🔓 UNLOCKED (Tap to Lock)'}
                </button>
                <select
                  value={lockConfig.target_audience}
                  onChange={(e) => updateAppLock(lockConfig.is_locked, e.target.value)}
                  className="bg-slate-800 rounded-xl px-2 font-bold"
                >
                  <option value="all">All Users</option>
                  <option value="new">New Users Only</option>
                  <option value="old">Old Users Only</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="font-black text-cyan-400">Generate Smart Access Key (5–11 chars)</div>
              <input
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                maxLength={11}
                placeholder="Enter 5-11 char key..."
                className="w-full bg-slate-800 rounded-xl px-3 py-2 outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={keyType}
                  onChange={(e) => setKeyType(e.target.value as any)}
                  className="bg-slate-800 rounded-xl px-2 py-2 font-bold"
                >
                  <option value="limited">Limited Uses (Auto-Delete)</option>
                  <option value="public">Public Unlimited</option>
                </select>
                {keyType === 'limited' && (
                  <input
                    type="number"
                    min={1}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className="w-20 bg-slate-800 rounded-xl px-2 py-2"
                  />
                )}
                <button onClick={generateAccessKey} className="flex-1 bg-cyan-600 rounded-xl font-black">
                  Create Key
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. QUESTION REPORTS RESOLVER */}
        {tab === 'reports' &&
          reports.map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
              <div className="flex justify-between font-bold text-amber-300">
                <span>
                  Q: {r.question_id} ({r.chapter_name})
                </span>
                <span>🚩 {r.reason_code}</span>
              </div>
              {r.student_note && <p className="text-slate-300">Note: {r.student_note}</p>}
              <button
                onClick={async () => {
                  await supabase.from('question_reports').update({ status: 'resolved' }).eq('id', r.id);
                  loadAll();
                }}
                className="px-3 py-1 rounded bg-emerald-600 font-bold text-[11px]"
              >
                ✓ Mark Resolved
              </button>
            </div>
          ))}
      </div>
    </div>
  );
};
