// src/App.tsx
import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { TopCommandHeader } from './components/TopCommandHeader';
import { AdvancedPracticeEngine } from './components/AdvancedPracticeEngine';
import { ArenaShieldLeaderboard } from './components/ArenaShieldLeaderboard';
import { SecretChatEngine } from './components/SecretChatEngine';
import { DinuFloatingAI } from './components/DinuFloatingAI';
import { AdminCommandCenterV2 } from './components/AdminCommandCenterV2';
import { MasterToolsHub } from './components/MasterToolsHub';
import { NeetReadinessCommandView } from './components/NeetReadinessCommandView';
import { OfflineVaultManagerView } from './components/OfflineVaultManagerView';
import { FormulaRevisionBank } from './components/FormulaRevisionBank';
import { ExamTimerAndWorkPlanner } from './components/ExamTimerAndWorkPlanner';
import { offlineVault, StudyFolderItem } from './services/offlineVaultDB';
import {
  normalizeUsername,
  normalizeAccessCode,
  safeJsonParse,
  safeLocalStorageGet,
  safeLocalStorageSet,
  safeLocalStorageRemove,
} from './services/runtimeIntegrityGuard';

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
  const [navStack, setNavStack] = useState<string[]>(['home']);
  const currentScreen = navStack[navStack.length - 1];

  const navigateTo = (screen: string) => setNavStack((prev) => [...prev, screen]);
  const goBack = () => setNavStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['home']));
  const goHome = () => setNavStack(['home']);

  const [currentUser, setCurrentUser] = useState<any>(() =>
    safeJsonParse<any>(safeLocalStorageGet('dinu_v2_user'), null)
  );
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset' | 'forgot_both'>('login');
  const [form, setForm] = useState({
    name: '',
    username: '',
    mobile: '',
    securityCode: '',
    secretCode: '',
  });

  const [onlineCount, setOnlineCount] = useState(1);
  const [lockConfig, setLockConfig] = useState<any>(null);
  const [isUnlockedLocally, setIsUnlockedLocally] = useState(
    () => sessionStorage.getItem('dinu_key_ok') === '1'
  );
  const [accessKeyInput, setAccessKeyInput] = useState('');

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const [showHiddenSlot1, setShowHiddenSlot1] = useState(false);
  const [showHiddenXyzVault, setShowHiddenXyzVault] = useState(false);
  const [xyzPinInput, setXyzPinInput] = useState('');
  const [xyzUnlocked, setXyzUnlocked] = useState(false);
  const [xyzSecretNote, setXyzSecretNote] = useState(
    () => safeLocalStorageGet('dinu_xyz_note') || ''
  );

  const [vaultItems, setVaultItems] = useState<StudyFolderItem[]>([]);
  const [newFolderItem, setNewFolderItem] = useState({
    folder: 'My Physics Notes',
    title: '',
    content: '',
  });
  const [communityMsgs, setCommunityMsgs] = useState<any[]>([]);
  const [communityInput, setCommunityInput] = useState('');

  const [reportingQuestion, setReportingQuestion] = useState<any | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportNote, setReportNote] = useState('');

  const [allPeers, setAllPeers] = useState<any[]>([]);
  const [activePeer, setActivePeer] = useState<any | null>(null);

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

  useEffect(() => {
    if (!currentUser) return;
    offlineVault.getStudyVaultItems().then(setVaultItems);
    offlineVault.syncChaptersFromWorker(import.meta.env.VITE_CLOUDFLARE_WORKER_URL);

    supabase
      .from('students')
      .select('id, name, username, shield_tier')
      .neq('id', currentUser.id)
      .limit(50)
      .then(({ data }) => data && setAllPeers(data));

    supabase
      .from('community_messages')
      .select('*')
      .order('id', { ascending: true })
      .limit(100)
      .then(({ data }) => data && setCommunityMsgs(data));

    const commChannel = supabase
      .channel('public_community_chat')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_messages' },
        (payload) => {
          setCommunityMsgs((prev) => [...prev.slice(-99), payload.new]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(commChannel);
    };
  }, [currentUser]);

  const handleAttemptComplete = async (correct: number, wrong: number) => {
    if (!currentUser || (correct === 0 && wrong === 0)) return;
    const scoreDelta = correct * 4 - wrong;

    await supabase.from('quiz_activity_logs').insert({
      user_id: currentUser.id,
      group_id: currentUser.group_id || null,
      correct_count: correct,
      wrong_count: wrong,
      score_delta: scoreDelta,
    });

    const updated = {
      ...currentUser,
      total_correct: (currentUser.total_correct || 0) + correct,
      total_wrong: (currentUser.total_wrong || 0) + wrong,
      net_rank_points: (currentUser.net_rank_points || 0) + scoreDelta,
    };

    await supabase
      .from('students')
      .update({
        total_correct: updated.total_correct,
        total_wrong: updated.total_wrong,
        net_rank_points: updated.net_rank_points,
      })
      .eq('id', currentUser.id);

    await supabase.rpc('sync_shield_and_protectors', { p_user_id: currentUser.id });
    setCurrentUser(updated);
    safeLocalStorageSet('dinu_v2_user', JSON.stringify(updated));
  };

  const sendCommunityMessage = async () => {
    const txt = communityInput.trim();
    if (!txt || !currentUser) return;
    setCommunityInput('');
    await supabase.from('community_messages').insert({
      sender_id: currentUser.id,
      sender_username: currentUser.username,
      sender_shield: currentUser.shield_tier || 'Bronze',
      message_text: txt,
    });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = normalizeUsername(form.username);
    const cleanSec = normalizeAccessCode(form.securityCode);
    const cleanSecret = normalizeAccessCode(form.secretCode);

    if (authMode === 'signup') {
      const { data, error } = await supabase
        .from('students')
        .insert({
          name: form.name.trim(),
          username: cleanUser,
          mobile: form.mobile.trim(),
          security_code: cleanSec,
          secret_code: cleanSecret,
        })
        .select()
        .single();
      if (error) return alert(error.message);
      safeLocalStorageSet('dinu_v2_user', JSON.stringify(data));
      setCurrentUser(data);
    } else if (authMode === 'login') {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('username', cleanUser)
        .eq('security_code', cleanSec)
        .single();
      if (error || !data) return alert('Invalid Username or Security Code!');
      await supabase.rpc('sync_shield_and_protectors', { p_user_id: data.id });
      safeLocalStorageSet('dinu_v2_user', JSON.stringify(data));
      setCurrentUser(data);
    } else if (authMode === 'reset') {
      const { data: user } = await supabase
        .from('students')
        .select('*')
        .eq('username', cleanUser)
        .single();
      if (!user) return alert('Username not found!');

      if (user.secret_code === cleanSecret && cleanSec) {
        await supabase.from('students').update({ security_code: cleanSec }).eq('id', user.id);
        alert('Security Code updated! Please login now.');
        setAuthMode('login');
      } else if (user.security_code === cleanSec && cleanSecret) {
        await supabase.from('students').update({ secret_code: cleanSecret }).eq('id', user.id);
        alert('Secret Code updated! Please login now.');
        setAuthMode('login');
      } else {
        alert('Enter the valid other code to reset, or use "Forgot Both / Find Help".');
      }
    }
  };

  const handleSendEmergencyTicket = async () => {
    const cleanUser = normalizeUsername(form.username);
    if (!cleanUser) return alert('Please enter your Username first!');
    const { data: user } = await supabase
      .from('students')
      .select('*')
      .eq('username', cleanUser)
      .single();
    if (!user) return alert('Username not found!');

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
    alert('🚨 Emergency Ticket sent to Master Admin!');
  };

  const submitQuestionReport = async () => {
    if (!reportingQuestion || !currentUser) return;
    await supabase.from('question_reports').insert({
      question_id: reportingQuestion.id,
      chapter_name: reportingQuestion.chapter_name || 'NEET Practice',
      reason_code: reportReason,
      student_note: reportNote.trim(),
      reported_by_username: currentUser.username,
    });
    alert('🚩 Report submitted to Admin!');
    setReportingQuestion(null);
    setReportNote('');
  };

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
            const { data: ok } = await supabase.rpc('verify_and_consume_key', {
              p_key: accessKeyInput.trim(),
            });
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
      </div>
    );
  }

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
                placeholder={
                  authMode === 'reset' ? 'New or Existing Security Code' : 'Security Code'
                }
                value={form.securityCode}
                onChange={(e) => setForm({ ...form, securityCode: e.target.value })}
                className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
              />
            )}

            {(authMode === 'signup' || authMode === 'reset') && (
              <input
                required={authMode === 'signup'}
                placeholder={
                  authMode === 'reset'
                    ? 'New or Existing Secret Code'
                    : 'Secret Code (Private Chat & Reset)'
                }
                value={form.secretCode}
                onChange={(e) => setForm({ ...form, secretCode: e.target.value })}
                className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
              />
            )}

            {authMode !== 'forgot_both' && (
              <button type="submit" className="w-full py-3 rounded-xl bg-cyan-600 font-black text-xs">
                {authMode === 'signup'
                  ? '🚀 Create Account'
                  : authMode === 'login'
                  ? '🔓 Login'
                  : '🔄 Reset Code'}
              </button>
            )}
          </form>

          {authMode === 'forgot_both' && (
            <div className="space-y-2 pt-1 text-xs">
              <button
                onClick={handleSendEmergencyTicket}
                className="w-full py-2.5 rounded-xl bg-rose-600 font-black"
              >
                🚨 Send Ticket to Admin Emergency Box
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
          const { data } = await supabase
            .from('students')
            .select('*')
            .eq('id', currentUser.id)
            .single();
          if (data) {
            setCurrentUser(data);
            safeLocalStorageSet('dinu_v2_user', JSON.stringify(data));
          }
          await offlineVault.syncChaptersFromWorker(import.meta.env.VITE_CLOUDFLARE_WORKER_URL);
        }}
        onOpenAdminLogin={() => setShowAdminLogin(true)}
        onOpenHiddenSlot1={() => setShowHiddenSlot1(true)}
        onOpenHiddenXyzVault={() => {
          setXyzUnlocked(false);
          setXyzPinInput('');
          setShowHiddenXyzVault(true);
        }}
        onOpenStreakModal={() =>
          alert(
            `🔥 Current Streak: ${currentUser.streak_days} Days | Freezes Available: ${currentUser.streak_freezes}`
          )
        }
        onOpenShieldModal={() =>
          alert(
            `🛡️ Shield League: ${currentUser.shield_tier} | Monthly Protectors Left: ${currentUser.shield_protectors_left}`
          )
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

      <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-3 py-1 flex items-center justify-between text-[11px] font-bold">
        <span className="text-emerald-600 dark:text-emerald-400">
          🎯 NEET UG 2027: {countdownText}
        </span>
        <span className="text-amber-500">🛡️ {currentUser.shield_tier} League</span>
      </div>

      <main className="flex-1">
        {currentScreen === 'home' && (
          <div className="p-3 space-y-4 pb-28">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 border border-indigo-500/30 text-white space-y-2.5">
              <div className="text-xs font-black text-cyan-400">DAILY 650+ RANK BOOSTER MISSION</div>
              <p className="text-xs text-slate-300">
                Welcome back, <b>{currentUser.name}</b>! Access your Readiness Analytics, Formula Bank,
                Study Timer, and Offline Vault anytime.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-black">
                <button
                  onClick={() => navigateTo('practice')}
                  className="py-2.5 rounded-xl bg-emerald-600 text-white shadow active:scale-95"
                >
                  ⚡ Start Drill
                </button>
                <button
                  onClick={() => navigateTo('readiness')}
                  className="py-2.5 rounded-xl bg-cyan-600 text-white shadow active:scale-95"
                >
                  📊 Readiness Hub
                </button>
                <button
                  onClick={() => navigateTo('formulas')}
                  className="py-2 rounded-xl bg-indigo-600 text-white shadow active:scale-95"
                >
                  📐 Formula Bank
                </button>
                <button
                  onClick={() => navigateTo('timer')}
                  className="py-2 rounded-xl bg-amber-600 text-white shadow active:scale-95"
                >
                  ⏱️ Study Timer
                </button>
              </div>
              <button
                onClick={() => navigateTo('vault')}
                className="w-full py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-bold"
              >
                💾 Offline Vault & 3-7-21d Mistake Queue
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-black text-amber-500">
                📁 My Personal Study Vault (Phone Local Storage)
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  placeholder="Folder Name"
                  value={newFolderItem.folder}
                  onChange={(e) => setNewFolderItem({ ...newFolderItem, folder: e.target.value })}
                  className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-2 outline-none"
                />
                <input
                  placeholder="Note / YouTube / PDF Title"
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
                    content: newFolderItem.title,
                    createdAt: Date.now(),
                  });
                  setVaultItems(await offlineVault.getStudyVaultItems());
                  setNewFolderItem({ ...newFolderItem, title: '' });
                }}
                className="w-full py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                + Save to Personal Folder (0 KB Server Load)
              </button>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {vaultItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] flex justify-between items-start gap-2"
                  >
                    <div>
                      <span className="font-black text-cyan-500">[{item.folderName}]</span> {item.title}
                    </div>
                    <button
                      onClick={async () => {
                        await offlineVault.deleteStudyVaultItem(item.id);
                        setVaultItems(await offlineVault.getStudyVaultItems());
                      }}
                      className="text-rose-400 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-black text-emerald-500">
                💬 All-India Aspirants Live Community (Latest 100)
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5 bg-slate-950/60 p-2.5 rounded-xl text-[11px]">
                {communityMsgs.map((m) => (
                  <div key={m.id}>
                    <span className="font-black text-cyan-400">@{m.sender_username}</span>{' '}
                    <span className="text-[9px] text-amber-400">[{m.sender_shield}]</span>:{' '}
                    {m.message_text}
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5 text-xs">
                <input
                  value={communityInput}
                  onChange={(e) => setCommunityInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendCommunityMessage()}
                  placeholder="Discuss NEET doubts with peers..."
                  className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 outline-none"
                />
                <button
                  onClick={sendCommunityMessage}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                >
                  Post
                </button>
              </div>
            </div>
          </div>
        )}

        {currentScreen === 'practice' && (
          <AdvancedPracticeEngine
            onReportQuestion={(q) => setReportingQuestion(q)}
            onAttemptComplete={handleAttemptComplete}
          />
        )}

        {currentScreen === 'readiness' && (
          <NeetReadinessCommandView onStartRecommendedDrill={() => navigateTo('practice')} />
        )}

        {currentScreen === 'formulas' && <FormulaRevisionBank />}

        {currentScreen === 'timer' && <ExamTimerAndWorkPlanner />}

        {currentScreen === 'vault' && <OfflineVaultManagerView />}

        {currentScreen === 'arena' && (
          <ArenaShieldLeaderboard
            currentUser={currentUser}
            onStartBattle={() => alert('⚔️ Live 1v1 Duel & Sunday All-India CBT Arena Ready!')}
          />
        )}

        {currentScreen === 'chat' &&
          (activePeer ? (
            <SecretChatEngine
              currentUser={currentUser}
              peerUser={activePeer}
              onBack={() => setActivePeer(null)}
            />
          ) : (
            <div className="p-3 space-y-2 pb-28">
              <div className="text-xs font-black text-cyan-400 mb-2">
                🔒 Select Aspirant for Secret Encrypted Chat
              </div>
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
          <MasterToolsHub
            currentUser={currentUser}
            onOpenAdmin={() => setShowAdminLogin(true)}
            onLogout={() => {
              safeLocalStorageRemove('dinu_v2_user');
              setCurrentUser(null);
            }}
          />
        )}

        {currentScreen === 'profile' && (
          <div className="p-4 space-y-3 pb-28 text-xs">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="text-base font-black text-cyan-400">{currentUser.name}</div>
              <div>
                Username: <b>@{currentUser.username}</b>
              </div>
              <div>
                Mobile: <b>{currentUser.mobile}</b>
              </div>
              <div>
                Shield League:{' '}
                <b className="text-amber-400">
                  {currentUser.shield_tier} ({currentUser.shield_protectors_left} Protectors)
                </b>
              </div>
              <div>
                Net Rank Points:{' '}
                <b className="text-emerald-400">{currentUser.net_rank_points || 0} pts</b>
              </div>
            </div>
          </div>
        )}

        {currentScreen === 'notifications' && (
          <div className="p-4 space-y-2 pb-28 text-xs">
            <div className="p-3 rounded-xl bg-slate-900 border border-cyan-500/30">
              🎉 <b>Welcome to DINU NEET 2027 V2!</b> Your Cloud & Offline Vault are 100% synced.
            </div>
          </div>
        )}
      </main>

      {showHiddenSlot1 && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-5">
          <div className="w-full max-w-sm bg-slate-900 border border-cyan-500/40 rounded-3xl p-4 space-y-3 text-white text-xs">
            <div className="flex justify-between items-center">
              <span className="font-black text-cyan-400">
                ⚡ Secret Formula & Rapid Revision Drawer
              </span>
              <button
                onClick={() => setShowHiddenSlot1(false)}
                className="px-2 py-1 bg-slate-800 rounded"
              >
                ✕
              </button>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-300">
              <div className="p-2 rounded-lg bg-slate-800">
                <b>Optics:</b> β = λD/d | Power P = 100/f(cm)
              </div>
              <div className="p-2 rounded-lg bg-slate-800">
                <b>Thermo:</b> ΔG = ΔH - TΔS (Spontaneous if ΔG &lt; 0)
              </div>
              <div className="p-2 rounded-lg bg-slate-800">
                <b>Genetics:</b> Chargaff&apos;s Rule: A + G = T + C
              </div>
            </div>
          </div>
        </div>
      )}

      {showHiddenXyzVault && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-5">
          <div className="w-full max-w-sm bg-slate-900 border border-purple-500/40 rounded-3xl p-4 space-y-3 text-white text-xs">
            <div className="flex justify-between items-center">
              <span className="font-black text-purple-400">🔐 Hidden XYZ Personal Vault</span>
              <button
                onClick={() => setShowHiddenXyzVault(false)}
                className="px-2 py-1 bg-slate-800 rounded"
              >
                ✕
              </button>
            </div>
            {!xyzUnlocked ? (
              <div className="space-y-2">
                <p className="text-slate-400 text-[11px]">
                  Enter your Secret Code to unlock your private device-only locker:
                </p>
                <input
                  type="password"
                  value={xyzPinInput}
                  onChange={(e) => setXyzPinInput(e.target.value)}
                  placeholder="Enter Secret Code..."
                  className="w-full bg-slate-800 rounded-xl px-3 py-2.5 outline-none"
                />
                <button
                  onClick={() => {
                    if (xyzPinInput.trim() === currentUser.secret_code) setXyzUnlocked(true);
                    else alert('Incorrect Secret Code!');
                  }}
                  className="w-full py-2.5 rounded-xl bg-purple-600 font-black"
                >
                  Unlock XYZ Vault
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={xyzSecretNote}
                  onChange={(e) => {
                    setXyzSecretNote(e.target.value);
                    safeLocalStorageSet('dinu_xyz_note', e.target.value);
                  }}
                  placeholder="Write private notes, links, or passwords (Stored 100% locally on your phone)..."
                  className="w-full bg-slate-800 rounded-xl p-3 outline-none"
                />
                <div className="text-[10px] text-emerald-400">
                  ✓ Auto-saved locally on this device only.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {reportingQuestion && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end">
          <div className="w-full bg-slate-900 border-t border-slate-800 rounded-t-3xl p-4 space-y-3 text-white text-xs">
            <div className="flex justify-between items-center">
              <span className="font-black text-rose-400">
                🚩 Report Question ({reportingQuestion.id})
              </span>
              <button
                onClick={() => setReportingQuestion(null)}
                className="px-2 py-1 bg-slate-800 rounded"
              >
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
            <button
              onClick={submitQuestionReport}
              className="w-full py-3 rounded-xl bg-rose-600 font-black"
            >
              Submit Report
            </button>
          </div>
        </div>
      )}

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
              <button
                onClick={() => setShowAdminLogin(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 font-bold"
              >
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

      <DinuFloatingAI />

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
