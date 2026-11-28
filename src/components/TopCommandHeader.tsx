// src/components/TopCommandHeader.tsx
import React, { useState, useRef, useEffect } from 'react';

interface TopCommandHeaderProps {
  isSubScreen: boolean;
  screenTitle?: string;
  onBack: () => void;
  onGoHome: () => void;
  onRefreshSync: () => Promise<void>;
  onOpenAdminLogin: () => void;
  onOpenHiddenSlot1: () => void;
  onOpenHiddenXyzVault: () => void;
  onOpenStreakModal: () => void;
  onOpenShieldModal: () => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onOpenMenu: () => void;
  onlineCount: number;
  streakDays: number;
  shieldTier: string;
  shieldProtectorsLeft: number;
  unreadNotifications: number;
  isExamMode?: boolean;
  examTimerText?: string;
  onSubmitExam?: () => void;
}

const triggerHaptic = (pattern: number | number[] = 12) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
};

export const TopCommandHeader: React.FC<TopCommandHeaderProps> = ({
  isSubScreen,
  screenTitle,
  onBack,
  onGoHome,
  onRefreshSync,
  onOpenAdminLogin,
  onOpenHiddenSlot1,
  onOpenHiddenXyzVault,
  onOpenStreakModal,
  onOpenShieldModal,
  onOpenNotifications,
  onOpenProfile,
  onOpenMenu,
  onlineCount,
  streakDays,
  shieldTier,
  shieldProtectorsLeft,
  unreadNotifications,
  isExamMode = false,
  examTimerText = '03:00:00',
  onSubmitExam,
}) => {
  const [isDark, setIsDark] = useState<boolean>(() => localStorage.getItem('dinu_theme') !== 'light');
  const [zoomPercent, setZoomPercent] = useState<number>(() => Number(localStorage.getItem('dinu_zoom') || 100));
  const [showZoomBar, setShowZoomBar] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Precision Multi-Tap Timers (Prevents accidental single/double/triple collisions)
  const logoTimer = useRef<number | null>(null);
  const logoTapCount = useRef(0);

  const nameTimer = useRef<number | null>(null);
  const nameTapCount = useRef(0);

  const themeTimer = useRef<number | null>(null);
  const themeTapCount = useRef(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('dinu_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${(zoomPercent / 100) * 16}px`;
    localStorage.setItem('dinu_zoom', String(zoomPercent));
  }, [zoomPercent]);

  // 1. LOGO: 1-Tap Live Sync Refresh | 2-Tap Hidden Slot #1
  const handleLogoTap = () => {
    triggerHaptic(10);
    logoTapCount.current += 1;
    if (logoTimer.current) window.clearTimeout(logoTimer.current);

    logoTimer.current = window.setTimeout(async () => {
      const taps = logoTapCount.current;
      logoTapCount.current = 0;

      if (taps >= 2) {
        triggerHaptic([20, 40, 20]);
        onOpenHiddenSlot1();
      } else {
        setIsSyncing(true);
        await onRefreshSync();
        setIsSyncing(false);
        setSyncToast('Synced ✓');
        setTimeout(() => setSyncToast(null), 1500);
      }
    }, 260);
  };

  // 2. DINU NAME: 1-Tap Home | 3-Tap Secret Admin Login
  const handleDinuNameTap = () => {
    triggerHaptic(10);
    nameTapCount.current += 1;
    if (nameTimer.current) window.clearTimeout(nameTimer.current);

    nameTimer.current = window.setTimeout(() => {
      const taps = nameTapCount.current;
      nameTapCount.current = 0;

      if (taps >= 3) {
        triggerHaptic([30, 50, 30]);
        onOpenAdminLogin();
      } else if (taps === 1) {
        onGoHome();
      }
    }, 330);
  };

  // 3. THEME BUTTON: 1-Tap Dark/Light | 2-Tap Hidden XYZ Vault
  const handleThemeTap = () => {
    triggerHaptic(12);
    themeTapCount.current += 1;
    if (themeTimer.current) window.clearTimeout(themeTimer.current);

    themeTimer.current = window.setTimeout(() => {
      const taps = themeTapCount.current;
      themeTapCount.current = 0;

      if (taps >= 2) {
        triggerHaptic([25, 45, 25]);
        onOpenHiddenXyzVault();
      } else {
        setIsDark((prev) => !prev);
      }
    }, 260);
  };

  // MORPHING CBT EXAM MODE HEADER
  if (isExamMode) {
    return (
      <header className="sticky top-0 z-50 select-none bg-slate-950/95 backdrop-blur-md border-b border-slate-800 px-3 py-2 pt-[max(0.45rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-7 w-7 rounded-full bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center shadow">
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </span>
            <span className="font-mono text-xs font-black text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-lg">
              ⏱ {examTimerText}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowZoomBar((s) => !s)}
              className="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold active:scale-95"
            >
              A±
            </button>
            <button
              onClick={handleThemeTap}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs active:scale-95"
            >
              {isDark ? '☀️' : '🌙'}
            </button>
            <button
              onClick={onSubmitExam}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow active:scale-95"
            >
              Submit Test
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 select-none bg-white/95 dark:bg-[#080c14]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 pt-[max(0.35rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between px-2 py-1.5 gap-1">
        {/* LEFT SECTION: Back Button + Logo + DINU + Live Online */}
        <div className="flex items-center gap-1.5 min-w-0">
          {isSubScreen && (
            <button
              onClick={() => {
                triggerHaptic(10);
                onBack();
              }}
              aria-label="Go Back"
              className="flex items-center justify-center h-8 w-8 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-black active:scale-90 transition"
            >
              ←
            </button>
          )}

          {/* 1. APP LOGO (1-Tap Sync, 2-Tap Hidden Slot #1) */}
          <button
            onClick={handleLogoTap}
            title="1-Tap: Sync | 2-Tap: Formula Vault"
            className={`relative h-8 w-8 shrink-0 rounded-full bg-gradient-to-tr from-rose-600 via-red-500 to-amber-500 flex items-center justify-center shadow-md shadow-rose-500/30 active:scale-90 transition ${
              isSyncing ? 'animate-spin' : ''
            }`}
          >
            <span className="h-3 w-3 rounded-full bg-white/95" />
          </button>

          {/* 2. APP NAME DINU (1-Tap Home, 3-Tap Secret Admin Login) */}
          <button
            onClick={handleDinuNameTap}
            className="flex flex-col items-start leading-none min-w-0 active:scale-95 transition"
          >
            <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white truncate max-w-[92px]">
              {isSubScreen && screenTitle ? screenTitle : 'DINU'}
            </span>
            <span className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {syncToast || `${onlineCount} Live`}
            </span>
          </button>
        </div>

        {/* RIGHT SECTION: Streak, Shield, Zoom, Theme, Bell, Profile, Menu */}
        <div className="flex items-center gap-1 shrink-0">
          {/* 3. STREAK */}
          <button
            onClick={() => {
              triggerHaptic(10);
              onOpenStreakModal();
            }}
            className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/25 text-orange-600 dark:text-orange-400 text-[11px] font-black active:scale-95"
          >
            🔥<span>{streakDays}</span>
          </button>

          {/* 4. SHIELD + MONTHLY PROTECTORS */}
          <button
            onClick={() => {
              triggerHaptic(10);
              onOpenShieldModal();
            }}
            title={`Shield: ${shieldTier} (${shieldProtectorsLeft} Protectors Left)`}
            className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[11px] font-black active:scale-95"
          >
            🛡️<span>{shieldProtectorsLeft}</span>
          </button>

          {/* 5. ZOOM A± */}
          <button
            onClick={() => {
              triggerHaptic(10);
              setShowZoomBar((prev) => !prev);
            }}
            className="px-1.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-extrabold active:scale-95"
          >
            A±
          </button>

          {/* 6. DARK/LIGHT + DOUBLE-TAP HIDDEN XYZ VAULT */}
          <button
            onClick={handleThemeTap}
            title="1-Tap: Theme | 2-Tap: Hidden XYZ Vault"
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs active:scale-95"
          >
            {isDark ? '☀️' : '🌙'}
          </button>

          {/* 7. NOTIFICATIONS */}
          <button
            onClick={() => {
              triggerHaptic(10);
              onOpenNotifications();
            }}
            className="relative p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs active:scale-95"
          >
            🔔
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center">
                {unreadNotifications}
              </span>
            )}
          </button>

          {/* 8. PROFILE */}
          <button
            onClick={() => {
              triggerHaptic(10);
              onOpenProfile();
            }}
            className="p-1.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-xs active:scale-95"
          >
            👤
          </button>

          {/* 9. MASTER MENU */}
          <button
            onClick={() => {
              triggerHaptic(10);
              onOpenMenu();
            }}
            className="p-1.5 rounded-lg bg-slate-900 dark:bg-cyan-500/20 text-white dark:text-cyan-300 text-xs font-black active:scale-95"
          >
            ☰
          </button>
        </div>
      </div>

      {/* ACCESSIBILITY ZOOM SLIDER (80% - 150%) */}
      {showZoomBar && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-bold text-slate-600 dark:text-slate-300">Zoom: {zoomPercent}%</span>
          <input
            type="range"
            min={80}
            max={150}
            step={5}
            value={zoomPercent}
            onChange={(e) => setZoomPercent(Number(e.target.value))}
            className="flex-1 accent-cyan-500"
          />
          <button
            onClick={() => setZoomPercent(100)}
            className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200"
          >
            Reset
          </button>
        </div>
      )}
    </header>
  );
};
