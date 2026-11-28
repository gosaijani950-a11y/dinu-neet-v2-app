import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { TopCommandHeader } from './components/TopCommandHeader';
import { ArenaShieldLeaderboard } from './components/ArenaShieldLeaderboard';
import { SecretChatEngine } from './components/SecretChatEngine';
import { DinuFloatingAI } from './components/DinuFloatingAI';
import { AdminCommandCenterV2 } from './components/AdminCommandCenterV2';
import { offlineVault, StudyFolderItem } from './services/offlineVaultDB';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const REPORT_REASONS = [
  'Wrong Answer Key',
  'Typo / Spelling / Formula Error',
  'Out of NCERT / Deleted Syllabus',
  'Missing / Blurry Diagram or Graph',
  'Incomplete / Ambiguous Options',
  'Wrong NCERT Page / Citation Tag',
  'Better Shortcut / Trick Suggestion (Bounty)',
];

export default function App() {
  // Navigation Stack for True Hardware/UI "Back (←)" vs "Home (🏠)"
  const [navStack, setNavStack] = useState<string[]>(['home']);
  const currentScreen = navStack[navStack.length - 1];

  const navigateTo = (screen: string) => setNavStack((prev) => [...prev, screen]);
  const goBack = () => setNavStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['home']));
  const goHome = () => setNavStack(['home']);

  // User Session & Auth States
  const [currentUser, setCurrentUser] = useState<any>(() => {
    const saved = localStorage.getItem('dinu_v2_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset' | 'forgot_both'>('login');
  const [form, setForm] = useState({ name: '', username: '', mobile: '', securityCode: '', secretCode: '' });

  // Live Online Count, Lock Screen, Admin Login & Modals
  const [onlineCount, setOnlineCount] = useState(1);
  const [lockConfig, setLockConfig] = useState<any>(null);
  const [isUnlockedLocally, setIsUnlockedLocally] = useState(() => sessionStorage.getItem('dinu_key_ok') === '1');
  const [accessKeyInput, setAccessKeyInput] = useState('');

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  // Study Vault Folders & Question Reporting States
  const [vaultItems, setVaultItems] = useState<StudyFolderItem[]>([]);
  const [newFolderItem, setNewFolderItem] = useState({ folder: 'My Physics Notes', title: '', content: '' });
  const [reportingQuestion, setReportingQuestion] = useState<any | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportNote, setReportNote] = useState('');

  // Secret Chat Peer Selection
  const [allPeers, setAllPeers] = useState<any[]>([]);
  const [activePeer, setActivePeer] = useState<any | null>(null);

  // Live NEET 2027 Countdown Ticker
  const [countdownText, setCountdownText] = useState('');
  useEffect(() => {
    const target = new Date('2027-05-02T14:00:00+05:30').getTime();
    const timer = setInterval(() => {
      const diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      setCountdownText(`${d}d ${h}h ${m}m Left`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Realtime Presence (Live 🟢 Online Counter) & Real-Time App Lock Listener
  useEffect(() => {
    supabase
      .from('app_lock_config')
      .select('*')
      .eq('id', 1)
      .single()
      .then(({ data }) => data && setLockConfig(data));

    const globalChannel = supabase.channel('dinu_global_presence', {
      config: { presence: { key: currentUser?.id || `guest_${Math.random()}` } },
    });

    globalChannel
      .on('presence', { event: 'sync' }, () => {
        const count = Object.keys(globalChannel.presenceState()).length;
        setOnlineCount(Math.max(1, count));
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'app_lock_config', filter: 'id=eq.1' },
        (payload) => setLockConfig(payload.new)
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await globalChannel.track({ online: true });
        }
      });

    return () => {
      supabase.removeChannel(globalChannel);
    };
  }, [currentUser?.id]);

  // Load Study Vault & Peers when logged in
  useEffect(() => {
    if (!currentUser) return;
    offlineVault.getStudyVaultItems().then(setVaultItems);
    supabase
      .from('students')
      .select('id, name, username, shield_tier')
      .neq('id', currentUser.id)
      .limit(50)
      .then(({ data }) => data && setAllPeers(data));
  }, [currentUser]);

  // AUTH HANDLERS (Sign Up, Login, Cross-Code Reset, Emergency Box Ticket)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'signup') {
      const { data, error } = await supabase
        .from('students')
        .insert({
          name: form.name.trim(),
          username: form.username.trim().toLowerCase(),
          mobile: form.mobile.trim(),
          security_code: form.securityCode.trim(),
          secret_code: form.secretCode.trim(),
        })
        .select()
        .single();
      if (error) return alert(error.message);
      localStorage.setItem('dinu_v2_user', JSON.stringify(data));
      setCurrentUser(data);
    } else if (authMode === 'login') {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('username', form.username.trim().toLowerCase())
        .eq('security_code', form.securityCode.trim())
        .single();
      if (error || !data) return alert('Invalid Username or Security Code!');
      await supabase.rpc('sync_shield_and_protectors', { p_user_id: data.id });
      localStorage.setItem('dinu_v2_user', JSON.stringify(data));
      setCurrentUser(data);
    } else if (authMode === 'reset') {
      // Cross-verification: Reset Security using Secret OR Reset Secret using Security
      const { data: user } = await supabase
        .from('students')
        .select('*')
        .eq('username', form.username.trim().toLowerCase())
        .single();
      if (!user) return alert('Username not found!');

      if (user.secret_code === form.secretCode.trim() && form.securityCode) {
        await supabase.from('students').update({ security_code: form.securityCode.trim() }).eq('id', user.id);
        alert('Security Code updated! Please login now.');
        setAuthMode('login');
      } else if (user.security_code === form.securityCode.trim() && form.secretCode) {
        await supabase.from('students').update({ secret_code: form.secretCode.trim() }).eq('id', user.id);
        alert('Secret Code updated! Please login now.');
        setAuthMode('login');
      } else {
        alert('To reset one code, you must enter the correct other code—or use "Forgot Both / Find Help".');
      }
    }
  };

  // Send Emergency Box Ticket (Full User Profile to Admin Panel)
  const handleSendEmergencyTicket = async () => {
    if (!form.username.trim()) return alert('Please enter your Username first!');
    const { data: user } = await supabase
      .from('students')
      .select('*')
      .eq('username', form.username.trim().toLowerCase())
      .single();
    if (!user) return alert('Username not found in registry!');

    await supabase.from('emergency_tickets').insert({
      student_id: user.id,
      full_name: user.name,
      username: user.username,
      mobile: user.mobile,
      security_code: user.security_code,
      secret_code: user.secret_code,
      streak_days: user.streak_days,
      shield_tier: user.shield_tier,
    });
    alert('🚨 Emergency Ticket sent to Master Admin! You will receive your codes shortly.');
  };

  // Submit 7-Reason Question Report
  const submitQuestionReport = async () => {
    if (!reportingQuestion || !currentUser) return;
    await supabase.from('question_reports').insert({
      question_id: reportingQuestion.id,
      chapter_name: reportingQuestion.chapter_name || 'NEET Practice',
      reason_code: reportReason,
      student_note: reportNote.trim(),
      reported_by_username: currentUser.username,
    });
    alert('🚩 Report submitted to Admin! Thank you for improving DINU NEET V2.');
    setReportingQuestion(null);
    setReportNote('');
  };

  // REAL-TIME FULL-SCREEN LOCK GUARD
  if (lockConfig?.is_locked && !isUnlockedLocally && !isAdminOpen) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="h-16 w-16 rounded-full bg-rose-600/20 border border-rose-500 flex items-center justify-center text-3xl">
          🔒
        </div>
        <h1 className="text-xl font-black text-rose-400">DINU NEET 2027 V2 LOCKED</h1>
        <p className="text-xs text-slate-300 max-w-xs">{lockConfig.lock_message}</p>
        <input
          value={accessKeyInput}
          onChange={(e) => setAccessKeyInput(e.target.value)}
          placeholder="Enter 5–11 char Access Key..."
          className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-center text-sm font-mono uppercase"
        />
        <button
          onClick={async () => {
            const { data: ok } = await supabase.rpc('verify_and_consume_key', { p_key: accessKeyInput.trim() });
            if (ok) {
              sessionStorage.setItem('dinu_key_ok', '1');
              setIsUnlockedLocally(true);
            } else {
              alert('Invalid or expired Access Key!');
            }
          }}
          className="w-full max-w-xs py-3 rounded-xl bg-cyan-600 font-black text-xs"
        >
          🔓 Unlock App Now
        </button>
        <a
          href={`https://wa.me/${lockConfig.whatsapp_number}?text=${encodeURIComponent('Access key 🔑 ?')}`}
          target="_blank"
          rel="noreferrer"
          className="text-xs text-emerald-400 underline font-bold"
        >
          📲 Ask Admin on WhatsApp for Access Key
        </a>
      </div>
    );
  }

  // LOGIN / SIGNUP / CODE RECOVERY SCREEN
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-center p-5">
        <div className="max-w-sm mx-auto w-full bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-2xl">
          <div className="text-center">
            <h1 className="text-xl font-black text-cyan-400">DINU NEET 2027 V2</h1>
            <p className="text-[11px] text-slate-400">Dual-Code Secured Cloud & Offline Vault</p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-2.5 text-xs">
            {authMode === 'signup' && (
              <>
                <input
                  required
                  placeholder="Full Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
                />
                <input
                  required
                  placeholder="Mobile Number"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </>
            )}

            <input
              required
              placeholder="Unique Username (e.g. dinu_07)"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
            />

            {authMode !== 'forgot_both' && (
              <input
                required={authMode !== 'reset'}
                placeholder={authMode === 'reset' ? 'New or Existing Security Code' : 'Security Code'}
                value={form.securityCode}
                onChange={(e) => setForm({ ...form, securityCode: e.target.value })}
                className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
              />
            )}

            {(authMode === 'signup' || authMode === 'reset') && (
              <input
                required={authMode === 'signup'}
                placeholder={authMode === 'reset' ? 'New or Existing Secret Code' : 'Secret Code (For Private Chat & Reset)'}
                value={form.secretCode}
                onChange={(e) => setForm({ ...form, secretCode: e.target.value })}
                className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
              />
            )}

            {authMode !== 'forgot_both' && (
              <button type="submit" className="w-full py-3 rounded-xl bg-cyan-600 font-black text-xs">
                {authMode === 'signup' ? '🚀 Create Account' : authMode === 'login' ? '🔓 Login' : '🔄 Reset Code'}
              </button>
            )}
          </form>

          {/* FORGOT BOTH / FIND HELP 2-BUTTON RECOVERY */}
          {authMode === 'forgot_both' && (
            <div className="space-y-2 pt-1 text-xs">
              <a
                href={`https://wa.me/${lockConfig?.whatsapp_number || '910000000000'}?text=${encodeURIComponent(
                  `Hello Admin, I forgot both my Security & Secret codes for Username: @${form.username}. Please help reset my DINU NEET account.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="block w-full text-center py-2.5 rounded-xl bg-emerald-600 font-black"
              >
                📲 1. Message Admin on WhatsApp (Auto-Filled)
              </a>
              <button
                onClick={handleSendEmergencyTicket}
                className="w-full py-2.5 rounded-xl bg-rose-600 font-black"
              >
                🚨 2. Send Ticket to Admin Emergency Box
              </button>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-800 text-[11px] text-cyan-400 font-bold">
            <button onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}>
              {authMode === 'login' ? 'New Student? Sign Up' : 'Already Signed Up? Login'}
            </button>
            <button onClick={() => setAuthMode('reset')}>Reset 1 Code</button>
            <button onClick={() => setAuthMode('forgot_both')} className="text-rose-400">
              Forgot Both / Find Help
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MAIN APP SHELL
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#060911] text-slate-900 dark:text-white flex flex-col">
      <TopCommandHeader
        isSubScreen={navStack.length > 1 || Boolean(activePeer)}
        screenTitle={activePeer ? `@${activePeer.username}` : currentScreen.toUpperCase()}
        onBack={() => (activePeer ? setActivePeer(null) : goBack())}
        onGoHome={() => {
          setActivePeer(null);
          goHome();
        }}
        onRefreshSync={async () => {
          const { data } = await supabase.from('students').select('*').eq('id', currentUser.id).single();
          if (data) {
            setCurrentUser(data);
            localStorage.setItem('dinu_v2_user', JSON.stringify(data));
          }
        }}
        onOpenAdminLogin={() => setShowAdminLogin(true)}
        onOpenStreakModal={() => alert(`🔥 Current Streak: ${currentUser.streak_days} Days | Freezes: ${currentUser.streak_freezes}`)}
        onOpenShieldModal={() =>
          alert(`🛡️ Shield: ${currentUser.shield_tier} | Monthly Protectors Left: ${currentUser.shield_protectors_left}`)
        }
        onOpenNotifications={() => navigateTo('notifications')}
        onOpenProfile={() => navigateTo('profile')}
        onOpenMenu={() => navigateTo('menu')}
        onlineCount={onlineCount}
        streakDays={currentUser.streak_days}
        shieldTier={currentUser.shield_tier}
        shieldProtectorsLeft={currentUser.shield_protectors_left}
        unreadNotifications={1}
      />

      {/* LIVE COUNTDOWN TICKER */}
      <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-3 py-1 flex items-center justify-between text-[11px] font-bold">
        <span className="text-emerald-600 dark:text-emerald-400">🎯 NEET UG 2027: {countdownText}</span>
        <span className="text-amber-500">🛡️ {currentUser.shield_tier} League</span>
      </div>

      {/* DYNAMIC SCREENS */}
      <main className="flex-1">
        {currentScreen === 'home' && (
          <div className="p-3 space-y-4 pb-24">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 border border-indigo-500/30 text-white space-y-2">
              <div className="text-xs font-black text-cyan-400">DAILY 650+ RANK BOOSTER MISSION</div>
              <p className="text-xs text-slate-300">
                Welcome back, <b>{currentUser.name}</b>! Your personal adaptive revision & NCERT Trap Hunter are ready.
              </p>
              <button
                onClick={() => navigateTo('practice')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-black shadow active:scale-95"
              >
                ⚡ Start Today&apos;s Drill
              </button>
            </div>

            {/* PERSONAL STUDY VAULT & CUSTOM FOLDERS */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-black text-amber-500">📁 My Personal Study Vault (Phone Local Storage)</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  placeholder="Folder Name"
                  value={newFolderItem.folder}
                  onChange={(e) => setNewFolderItem({ ...newFolderItem, folder: e.target.value })}
                  className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-2 outline-none"
                />
                <input
                  placeholder="Title / YouTube Link"
                  value={newFolderItem.title}
                  onChange={(e) => setNewFolderItem({ ...newFolderItem, title: e.target.value })}
                  className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-2 outline-none"
                />
              </div>
              <button
                onClick={async () => {
                  if (!newFolderItem.title.trim()) return;
                  await offlineVault.saveToStudyVault({
                    id: `v_${Date.now()}`,
                    folderName: newFolderItem.folder,
                    itemType: 'note',
                    title: newFolderItem.title,
                    content: newFolderItem.content || newFolderItem.title,
                    createdAt: Date.now(),
                  });
                  setVaultItems(await offlineVault.getStudyVaultItems());
                  setNewFolderItem({ ...newFolderItem, title: '' });
                }}
                className="w-full py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                + Save to Personal Folder (0 KB Server Load)
              </button>

              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {vaultItems.map((item) => (
                  <div key={item.id} className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]">
                    <span className="font-black text-cyan-500">[{item.folderName}]</span> {item.title}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentScreen === 'practice' && (
          <div className="p-3 space-y-3 pb-24">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-cyan-400">Sample NEET 2027 Ultra-Advanced MCQ</span>
                <button
                  onClick={() => setReportingQuestion({ id: 'PHY_OPT_01', chapter_name: 'Wave Optics' })}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 text-[11px] font-bold"
                >
                  🚩 Report
                </button>
              </div>
              <p className="text-xs font-semibold">
                In Young&apos;s double-slit experiment, if the separation between coherent sources is halved and the distance of the screen is doubled, the fringe width becomes:
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {['Halved', 'Doubled', 'Four times', 'Unchanged'].map((opt, idx) => (
                  <button
                    key={opt}
                    onClick={() => alert(idx === 2 ? '✅ +4 Marks! Correct (β = λD/d)' : '❌ -1 Mark! Saved to Mistake Notebook')}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:border-cyan-500 border border-transparent text-left font-bold"
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentScreen === 'arena' && (
          <ArenaShieldLeaderboard
            currentUser={currentUser}
            onStartBattle={() => alert('⚔️ Matching you with a live opponent in your Shield League...')}
          />
        )}

        {currentScreen === 'chat' &&
          (activePeer ? (
            <SecretChatEngine currentUser={currentUser} peerUser={activePeer} onBack={() => setActivePeer(null)} />
          ) : (
            <div className="p-3 space-y-2 pb-24">
              <div className="text-xs font-black text-cyan-400 mb-2">🔒 Select Aspirant for Secret Encrypted Chat</div>
              {allPeers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setActivePeer(p)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <span className="font-bold">
                    {p.name} (@{p.username})
                  </span>
                  <span className="text-amber-400 font-bold">🛡️ {p.shield_tier}</span>
                </button>
              ))}
            </div>
          ))}

        {currentScreen === 'menu' && (
          <div className="p-4 space-y-3 pb-24 text-xs">
            <button
              onClick={() => setShowAdminLogin(true)}
              className="w-full py-3 rounded-xl bg-amber-600 text-white font-black"
            >
              🛡️ Admin Login (Or Triple-Tap &quot;DINU&quot; on Top Bar)
            </button>
            <button
              onClick={() => {
                localStorage.removeItem('dinu_v2_user');
                setCurrentUser(null);
              }}
              className="w-full py-3 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30 font-bold"
            >
              Logout
            </button>
          </div>
        )}
      </main>

      {/* 7-REASON QUESTION REPORT BOTTOM SHEET */}
      {reportingQuestion && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end">
          <div className="w-full bg-slate-900 border-t border-slate-800 rounded-t-3xl p-4 space-y-3 text-white text-xs">
            <div className="flex justify-between items-center">
              <span className="font-black text-rose-400">🚩 Report Question ({reportingQuestion.id})</span>
              <button onClick={() => setReportingQuestion(null)} className="px-2 py-1 bg-slate-800 rounded">
                ✕
              </button>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full bg-slate-800 rounded-xl px-3 py-2.5 font-bold"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
              placeholder="Optional explanation or NCERT page number..."
              className="w-full bg-slate-800 rounded-xl px-3 py-2.5"
            />
            <button onClick={submitQuestionReport} className="w-full py-3 rounded-xl bg-rose-600 font-black">
              Submit Report
            </button>
          </div>
        </div>
      )}

      {/* SECRET ADMIN LOGIN MODAL (Opened via Menu OR Triple-Tapping DINU) */}
      {showAdminLogin && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-5">
          <div className="w-full max-w-xs bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3 text-white text-xs">
            <div className="font-black text-amber-400 text-sm">🛡️ Master Owner Verification</div>
            <input
              type="password"
              value={adminPassInput}
              onChange={(e) => setAdminPassInput(e.target.value)}
              placeholder="Enter Master Admin Secret..."
              className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
            />
            <div className="flex gap-2">
              <button onClick={() => setShowAdminLogin(false)} className="flex-1 py-2 rounded-xl bg-slate-800 font-bold">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (adminPassInput.trim().length >= 4) {
                    setShowAdminLogin(false);
                    setIsAdminOpen(true);
                  }
                }}
                className="flex-1 py-2 rounded-xl bg-amber-600 font-black"
              >
                Enter Panel
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdminOpen && <AdminCommandCenterV2 onClose={() => setIsAdminOpen(false)} />}

      {/* FLOATING DINU AI SOLVER */}
      <DinuFloatingAI />

      {/* FIXED 4-TAB BOTTOM NAVIGATION DOCK */}
      {!activePeer && (
        <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 py-1.5 text-[11px] font-black">
          {[
            { id: 'home', label: 'Home', icon: '🏠' },
            { id: 'practice', label: 'Practice', icon: '📋' },
            { id: 'arena', label: 'Arena', icon: '🏆' },
            { id: 'chat', label: 'Secret Chat', icon: '🔒' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActivePeer(null);
                setNavStack([tab.id]);
              }}
              className={`flex flex-col items-center py-1 ${
                currentScreen === tab.id ? 'text-cyan-500' : 'text-slate-500'
              }`}
            >
              <span className="text-base">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
