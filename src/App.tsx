import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle,
  Cloud,
  Crown,
  Database,
  Lock,
  Medal,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import type { FamilyItem, GameScoreRecord, GroupAssignment, SimpleEventData } from './types';
import { DEFAULT_COLOR_GROUPS, partitionFamiliesFairly } from './utils/fairBalancer';
import {
  fetchEventFromSupabase,
  loadSupabaseConfig,
  pushEventToSupabase,
  saveSupabaseConfig,
  subscribeToSupabaseChanges,
} from './utils/supabase';

const STORAGE_KEY = 'family_fair_event_roster_2026_v4';
const THEME_KEY = 'family_fair_theme_v4';

export const OFFICIAL_EVENT_FAMILIES: FamilyItem[] = [
  { id: 'fam-1', name: 'Calitas Family', count: 5 },
  { id: 'fam-2', name: 'Banawa Family', count: 2 },
  { id: 'fam-3', name: 'Nono Dan Family', count: 6 },
  { id: 'fam-4', name: 'Nono Jun Family', count: 5 },
  { id: 'fam-5', name: 'Alburo Family', count: 7 },
  { id: 'fam-6', name: 'Remandaban Family', count: 2 },
  { id: 'fam-7', name: 'Daligdig Family', count: 4 },
  { id: 'fam-8', name: 'Estrella Family', count: 5 },
  { id: 'fam-9', name: 'Diaz Family', count: 2 },
  { id: 'fam-10', name: 'Capunong Family', count: 7 },
  { id: 'fam-11', name: 'Palic Family', count: 4 },
  { id: 'fam-12', name: 'Calicaran Family', count: 2 },
  { id: 'fam-13', name: 'Desalia Family', count: 3 },
  { id: 'fam-14', name: 'Grande Family', count: 4 },
  { id: 'fam-15', name: 'Tamayosa Family', count: 4 },
  { id: 'fam-16', name: 'Ursal Family', count: 7 },
  { id: 'fam-17', name: 'Paraiso Family', count: 4 },
  { id: 'fam-18', name: 'Blanco Family', count: 2 },
  { id: 'fam-19', name: 'Diocares Family', count: 3 },
  { id: 'fam-20', name: 'Paltip Family', count: 3 },
  { id: 'fam-21', name: 'Gomelan Family', count: 2 },
  { id: 'fam-22', name: 'Mugas Family', count: 3 },
  { id: 'fam-23', name: 'Galicia Family', count: 1 },
  { id: 'fam-24', name: 'Sulatorio Family', count: 1 },
  { id: 'fam-25', name: 'Adolfo Family', count: 2 },
  { id: 'fam-26', name: 'Agulan Family', count: 1 },
];

export function App() {
  const [activeTab, setActiveTab] = useState<'step1' | 'step2' | 'step3'>('step1');
  const [eventName, setEventName] = useState('Family Fair Games 2026');
  const [families, setFamilies] = useState<FamilyItem[]>([]);
  const [newFamilyName, setNewFamilyName] = useState('');
  const [newFamilyCount, setNewFamilyCount] = useState<number>(5);
  const [numGroups, setNumGroups] = useState<number>(3);
  const [assignments, setAssignments] = useState<GroupAssignment[]>([]);
  const [isFinalized, setIsFinalized] = useState<boolean>(false);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);

  const [games, setGames] = useState<GameScoreRecord[]>([]);
  const [gameInputName, setGameInputName] = useState('Sack Race');
  const [selectedWinnerId, setSelectedWinnerId] = useState<string>('');

  // Supabase cloud database sync state
  const [showDbModal, setShowDbModal] = useState<boolean>(false);
  const [dbUrl, setDbUrl] = useState<string>('');
  const [dbKey, setDbKey] = useState<string>('');
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const isRemoteUpdatingRef = useRef<boolean>(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored !== null) return stored === 'dark';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  // Apply dark mode class to <html>
  useEffect(() => {
    try {
      if (darkMode) {
        document.documentElement.classList.add('dark');
        localStorage.setItem(THEME_KEY, 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem(THEME_KEY, 'light');
      }
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Load Supabase config on mount
  useEffect(() => {
    const config = loadSupabaseConfig();
    setDbUrl(config.url);
    setDbKey(config.anonKey);
    setIsCloudConnected(Boolean(config.url && config.anonKey));
  }, []);

  // Initial Load from Cloud (if configured) or LocalStorage
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    async function initData() {
      const config = loadSupabaseConfig();
      if (config.url && config.anonKey) {
        setSyncStatus('syncing');
        const remote = await fetchEventFromSupabase();
        if (remote && Array.isArray(remote.families) && remote.families.length > 0) {
          isRemoteUpdatingRef.current = true;
          setEventName(remote.eventName || 'Family Fair Games 2026');
          setFamilies(remote.families);
          setNumGroups(remote.numGroups || 3);
          setAssignments(remote.assignments || []);
          setGames(remote.games || []);
          setIsFinalized(Boolean(remote.isFinalized));
          setSyncStatus('saved');
          setTimeout(() => {
            isRemoteUpdatingRef.current = false;
          }, 500);

          // Subscribe to live multi-device updates
          unsubscribe = subscribeToSupabaseChanges((updated) => {
            isRemoteUpdatingRef.current = true;
            if (updated.eventName) setEventName(updated.eventName);
            if (Array.isArray(updated.families)) setFamilies(updated.families);
            if (updated.numGroups) setNumGroups(updated.numGroups);
            if (Array.isArray(updated.assignments)) setAssignments(updated.assignments);
            if (Array.isArray(updated.games)) setGames(updated.games);
            if (typeof updated.isFinalized === 'boolean') setIsFinalized(updated.isFinalized);
            setTimeout(() => {
              isRemoteUpdatingRef.current = false;
            }, 500);
          });
          return;
        }
      }

      // Fallback to LocalStorage or 26 preloaded families
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.eventName) setEventName(parsed.eventName);
          if (Array.isArray(parsed.families) && parsed.families.length > 0) {
            setFamilies(parsed.families);
          } else {
            setFamilies(OFFICIAL_EVENT_FAMILIES);
          }
          if (parsed.numGroups) setNumGroups(parsed.numGroups);
          if (Array.isArray(parsed.assignments) && parsed.assignments.length > 0) {
            setAssignments(parsed.assignments);
          } else {
            setAssignments(partitionFamiliesFairly(OFFICIAL_EVENT_FAMILIES, parsed.numGroups || 3, false));
          }
          if (Array.isArray(parsed.games)) setGames(parsed.games);
          if (typeof parsed.isFinalized === 'boolean') setIsFinalized(parsed.isFinalized);
        } else {
          setFamilies(OFFICIAL_EVENT_FAMILIES);
          setAssignments(partitionFamiliesFairly(OFFICIAL_EVENT_FAMILIES, 3, false));
        }
      } catch {
        setFamilies(OFFICIAL_EVENT_FAMILIES);
        setAssignments(partitionFamiliesFairly(OFFICIAL_EVENT_FAMILIES, 3, false));
      }
    }

    initData();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Sync to LocalStorage & push to Supabase Cloud on changes
  useEffect(() => {
    if (families.length === 0) return;

    const payload: SimpleEventData = {
      eventName,
      families,
      numGroups,
      assignments,
      games,
      isFinalized,
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }

    // Push to Supabase if connected and not an incoming remote update
    if (isCloudConnected && !isRemoteUpdatingRef.current) {
      setSyncStatus('syncing');
      const timer = setTimeout(async () => {
        const ok = await pushEventToSupabase(payload);
        setSyncStatus(ok ? 'saved' : 'error');
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [eventName, families, numGroups, assignments, games, isFinalized, isCloudConnected]);

  // Save Supabase connection details from modal
  const handleSaveSupabaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbUrl.trim() || !dbKey.trim()) return;

    saveSupabaseConfig({ url: dbUrl.trim(), anonKey: dbKey.trim() });
    setIsCloudConnected(true);
    setShowDbModal(false);
    setSyncStatus('syncing');

    // Push current local state to newly connected database
    const ok = await pushEventToSupabase({
      eventName,
      families,
      numGroups,
      assignments,
      games,
      isFinalized,
    });
    setSyncStatus(ok ? 'saved' : 'error');
  };

  // Divide or rebalance groups
  const handleDivideFairly = (fams = families, groups = numGroups, isRebalance = false) => {
    if (isFinalized) return;
    const partitioned = partitionFamiliesFairly(fams, groups, isRebalance, DEFAULT_COLOR_GROUPS);
    setAssignments(partitioned);
    if (partitioned.length > 0) {
      setSelectedWinnerId(partitioned[0].groupId);
    }
  };

  // Add Family
  const handleAddFamily = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFinalized) return;
    if (!newFamilyName.trim() || newFamilyCount <= 0) return;
    const newFam: FamilyItem = {
      id: `fam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: newFamilyName.trim(),
      count: Number(newFamilyCount),
    };
    const updated = [...families, newFam];
    setFamilies(updated);
    setNewFamilyName('');
    setNewFamilyCount(5);
    handleDivideFairly(updated, numGroups, false);
  };

  // Update Member Count for an existing Family
  const handleUpdateFamilyCount = (id: string, newCount: number) => {
    if (isFinalized) return;
    const safeCount = Math.max(0, newCount);
    const updated = families.map((f) => (f.id === id ? { ...f, count: safeCount } : f));
    setFamilies(updated);
    handleDivideFairly(updated, numGroups, false);
  };

  // Remove Family
  const handleRemoveFamily = (id: string) => {
    if (isFinalized) return;
    const updated = families.filter((f) => f.id !== id);
    setFamilies(updated);
    handleDivideFairly(updated, numGroups, false);
  };

  // Change group count (2, 3, 4, 5...)
  const handleChangeGroupCount = (newCount: number) => {
    if (isFinalized) return;
    setNumGroups(newCount);
    handleDivideFairly(families, newCount, false);
  };

  // Explicit Re-balance button clicked
  const handleRebalanceClick = () => {
    if (isFinalized) return;
    handleDivideFairly(families, numGroups, true);
  };

  // Reset to original 26 families list
  const handleResetToDefaultList = () => {
    if (window.confirm('Reset family list to the 26 added families?')) {
      setIsFinalized(false);
      setFamilies(OFFICIAL_EVENT_FAMILIES);
      handleDivideFairly(OFFICIAL_EVENT_FAMILIES, numGroups, false);
    }
  };

  // Finalize confirmation
  const handleConfirmFinalize = () => {
    setIsFinalized(true);
    setShowConfirmModal(false);
    setActiveTab('step3'); // Automatically take the user to games once finalized!
  };

  // Unlock if needed
  const handleUnlockList = () => {
    if (window.confirm('Unlock the list? This allows editing families and re-balancing groups again.')) {
      setIsFinalized(false);
    }
  };

  // Record a Game Winner
  const handleRecordWin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameInputName.trim()) return;
    const targetGroupId = selectedWinnerId || (assignments[0] ? assignments[0].groupId : '');
    const winnerGroup = assignments.find((g) => g.groupId === targetGroupId);
    if (!winnerGroup) return;

    const newGameRecord: GameScoreRecord = {
      id: `game-${Date.now()}`,
      gameNumber: games.length + 1,
      gameName: gameInputName.trim(),
      winnerGroupId: winnerGroup.groupId,
      winnerGroupName: winnerGroup.groupName,
      timestamp: Date.now(),
    };

    setGames([newGameRecord, ...games]);
  };

  // Reset or clear scores
  const handleResetScores = () => {
    if (window.confirm('Reset all recorded game scores?')) {
      setGames([]);
    }
  };

  // Compute total wins per group
  const groupWinsMap = games.reduce((acc, g) => {
    acc[g.winnerGroupId] = (acc[g.winnerGroupId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Sorted group standings (Champion, 1st Runner Up, 2nd Runner Up...)
  const rankedGroups = [...assignments].sort((a, b) => {
    const winsA = groupWinsMap[a.groupId] || 0;
    const winsB = groupWinsMap[b.groupId] || 0;
    if (winsB !== winsA) return winsB - winsA;
    return b.totalMembers - a.totalMembers;
  });

  const totalMembers = families.reduce((sum, f) => sum + f.count, 0);

  return (
    <div className="min-h-screen bg-slate-100/70 pb-20 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="text-lg font-black text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-amber-500 focus:outline-none dark:text-white"
              />
              {isFinalized && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                  <Lock className="h-3 w-3" />
                  Final List & Groups Locked
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fair Family Groups • {families.length} Families ({totalMembers} Total Members)
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Supabase Cloud Sync Status Button */}
            <button
              type="button"
              onClick={() => setShowDbModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition shadow-xs ${
                isCloudConnected
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
              title={isCloudConnected ? 'Connected to Supabase Database' : 'Connect Supabase Database'}
            >
              {isCloudConnected ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Cloud Sync: Live</span>
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Connect Database</span>
                </>
              )}
            </button>

            {isFinalized ? (
              <button
                type="button"
                onClick={handleUnlockList}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <Unlock className="h-3.5 w-3.5" />
                Unlock List
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                disabled={families.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md shadow-emerald-200 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 dark:shadow-none"
              >
                <Lock className="h-3.5 w-3.5" />
                Make Final List
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
              <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* STEP TABS NAVIGATION BAR */}
        <div className="mx-auto mt-3 max-w-6xl flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <div className="flex w-full rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80 sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('step1')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'step1'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Step 1: Families ({families.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('step2')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'step2'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Step 2: Groups ({numGroups})</span>
              {isFinalized && <Lock className="h-3 w-3 text-emerald-600" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('step3')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'step3'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              <span>Step 3: Games & Standings</span>
              {games.length > 0 && (
                <span className="rounded-full bg-amber-500 text-white text-[10px] px-1.5 py-0.2 font-black">
                  {games.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 space-y-6 sm:px-6">
        {/* STEP 1: ADD FAMILIES & MEMBERS COUNT */}
        {activeTab === 'step1' && (
          <section className={`rounded-2xl border p-5 shadow-xs transition ${
            isFinalized
              ? 'border-emerald-300 bg-white dark:border-emerald-900/40 dark:bg-slate-900'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Step 1
                  </span>
                  {isFinalized && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5" />
                      Final List Confirmed
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                  Family & Member Counts ({families.length} Families)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isFinalized
                    ? 'The roster is locked into final teams. To add more families or change counts, click "Unlock List".'
                    : 'All families and their member counts. You can edit counts, add more, or click "Reset List".'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {!isFinalized && (
                  <button
                    type="button"
                    onClick={handleResetToDefaultList}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline"
                    title="Reload original list of 26 families"
                  >
                    Reset to 26 Families
                  </button>
                )}
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
                    Total Playing:
                  </span>{' '}
                  <span className="text-lg font-black text-amber-600 dark:text-amber-400">
                    {totalMembers} members
                  </span>
                </div>
              </div>
            </div>

            {/* Add Family Inline Form (hidden when locked) */}
            {!isFinalized && (
              <form onSubmit={handleAddFamily} className="flex flex-wrap gap-2 mb-4">
                <input
                  type="text"
                  required
                  value={newFamilyName}
                  onChange={(e) => setNewFamilyName(e.target.value)}
                  placeholder="Add Another Family (e.g. Lopez Family)"
                  className="min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Members:
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    required
                    value={newFamilyCount}
                    onChange={(e) => setNewFamilyCount(Number(e.target.value))}
                    className="w-20 rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-sm font-bold text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-sm font-bold text-white shadow-xs hover:from-amber-600 hover:to-orange-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Family
                </button>
              </form>
            )}

            {/* Families Pill List */}
            <div className="flex flex-wrap gap-2">
              {families.map((fam) => (
                <div
                  key={fam.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold shadow-2xs dark:border-slate-800 dark:bg-slate-800/80"
                >
                  <span className="text-slate-800 dark:text-slate-200 font-bold">{fam.name}</span>
                  <div className="flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
                    {isFinalized ? (
                      <span className="font-bold text-amber-600 dark:text-amber-400">
                        {fam.count}
                      </span>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        value={fam.count}
                        onChange={(e) => handleUpdateFamilyCount(fam.id, Number(e.target.value))}
                        className="w-8 text-center font-bold text-amber-600 outline-none dark:text-amber-400 bg-transparent"
                      />
                    )}
                    <span className="text-[10px] text-slate-400">members</span>
                  </div>
                  {!isFinalized && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFamily(fam.id)}
                      className="text-slate-400 hover:text-rose-500 transition ml-0.5"
                      title="Remove family"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Next Step Button */}
            <div className="mt-8 pt-4 border-t border-slate-100 flex justify-end dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('step2')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:from-amber-600 hover:to-orange-700"
              >
                <span>Continue to Step 2: Divide into Groups</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 2: DIVIDE FAIRLY BY COLOR GROUPS */}
        {activeTab === 'step2' && (
          <section className={`rounded-2xl border p-5 shadow-xs transition ${
            isFinalized
              ? 'border-emerald-300 bg-white dark:border-emerald-900/40 dark:bg-slate-900'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Step 2
                  </span>
                  {isFinalized && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5" />
                      Final Groups Locked
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                  {isFinalized ? 'Official Tournament Groups' : 'Divide Fairly Into Color Groups'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isFinalized
                    ? 'These are the official groups for the games.'
                    : 'Click "Re-balance" anytime to generate fair groupings. Click "Make Final List" when satisfied.'}
                </p>
              </div>

              {/* Select Number of Groups Buttons (disabled when locked) */}
              <div className="flex items-center gap-2">
                {!isFinalized && (
                  <>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      Groups:
                    </span>
                    <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                      {[2, 3, 4, 5].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleChangeGroupCount(count)}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                            numGroups === count
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          {count} Groups
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleRebalanceClick}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95 transition"
                      title="Generate another fair balanced grouping"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Re-balance
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Groups Display Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {assignments.map((group) => {
                const wins = groupWinsMap[group.groupId] || 0;
                return (
                  <div
                    key={group.groupId}
                    className={`flex flex-col justify-between rounded-2xl border-2 p-4 transition ${group.colorConfig.borderClass} ${group.colorConfig.bgClass}`}
                  >
                    <div>
                      {/* Group Header */}
                      <div className="mb-3 flex items-center justify-between border-b border-black/10 pb-2 dark:border-white/10">
                        <div>
                          <h3 className={`text-lg font-black ${group.colorConfig.textClass}`}>
                            {group.groupName}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {group.families.length} {group.families.length === 1 ? 'Family' : 'Families'}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-black ${group.colorConfig.badgeClass}`}>
                            {group.totalMembers} Members
                          </span>
                          {wins > 0 && (
                            <div className="mt-1 flex items-center justify-end gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                              <Trophy className="h-3.5 w-3.5" />
                              {wins} {wins === 1 ? 'Win' : 'Wins'}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Families Inside This Group */}
                      <div className="space-y-1.5">
                        {group.families.map((f) => (
                          <div
                            key={f.familyId}
                            className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold shadow-2xs dark:bg-slate-900/80"
                          >
                            <span className="text-slate-800 dark:text-slate-200 truncate font-bold">
                              {f.familyName}
                            </span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {f.count} members
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Navigation Bottom Footer */}
            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('step1')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Step 1: Families</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('step3')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-700"
              >
                <span>Continue to Step 3: Games & Standings</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: PLAY GAMES & RECORD WINNERS */}
        {activeTab === 'step3' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-extrabold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                  Step 3
                </span>
                <h2 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                  Play Games & Record Group Wins
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick what game you're playing, select which group won (Red, Blue, Green, etc.), and save!
                </p>
              </div>

              {games.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetScores}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Scoreboard
                </button>
              )}
            </div>

            {/* Quick Record Winner Form */}
            <form onSubmit={handleRecordWin} className="flex flex-wrap items-center gap-3 mb-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Game Name
                </label>
                <input
                  type="text"
                  required
                  value={gameInputName}
                  onChange={(e) => setGameInputName(e.target.value)}
                  placeholder="e.g. Sack Race, Tug of War, Relay"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="min-w-[180px]">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Winning Group
                </label>
                <select
                  value={selectedWinnerId}
                  onChange={(e) => setSelectedWinnerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {assignments.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      {g.groupName} ({g.totalMembers} players)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:from-amber-600 hover:to-orange-700"
                >
                  <Trophy className="h-4 w-4" />
                  Record Win!
                </button>
              </div>
            </form>

            {/* Live Standings Leaderboard & Podium */}
            <div className="mb-6 space-y-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Official Tournament Standings
                </h3>
              </div>

              {/* Podium Display (Champion, 1st, 2nd) */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {rankedGroups.map((grp, rankIdx) => {
                  const wins = groupWinsMap[grp.groupId] || 0;
                  const isChampion = rankIdx === 0 && wins > 0;
                  const isSecond = rankIdx === 1;
                  const isThird = rankIdx === 2;

                  let rankTitle = `Rank #${rankIdx + 1}`;
                  let rankBadgeBg = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
                  let icon = <Award className="h-4 w-4" />;

                  if (isChampion) {
                    rankTitle = '🏆 CHAMPION';
                    rankBadgeBg = 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border-amber-300 dark:border-amber-600 font-black';
                    icon = <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
                  } else if (isSecond) {
                    rankTitle = '🥈 1st Place / Runner Up';
                    rankBadgeBg = 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200 font-bold';
                    icon = <Medal className="h-4 w-4 text-slate-500 dark:text-slate-300" />;
                  } else if (isThird) {
                    rankTitle = '🥉 2nd Place / Runner Up';
                    rankBadgeBg = 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300 font-bold';
                    icon = <Medal className="h-4 w-4 text-amber-700 dark:text-amber-500" />;
                  }

                  return (
                    <div
                      key={grp.groupId}
                      className={`relative flex flex-col justify-between rounded-2xl border-2 p-4 transition ${
                        isChampion
                          ? 'border-amber-400 ring-2 ring-amber-400/50 bg-amber-50/40 dark:border-amber-500 dark:bg-amber-950/20 shadow-md'
                          : `${grp.colorConfig.borderClass} ${grp.colorConfig.bgClass}`
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${rankBadgeBg}`}>
                            {icon}
                            <span>{rankTitle}</span>
                          </span>
                          <span className="text-xs font-bold text-slate-400">
                            {grp.totalMembers} players
                          </span>
                        </div>

                        <h4 className={`text-xl font-black ${grp.colorConfig.textClass}`}>
                          {grp.groupName}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {grp.families.length} families
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          Total Wins:
                        </span>
                        <div className="text-2xl font-black text-slate-900 dark:text-white">
                          {wins} {wins === 1 ? 'Win' : 'Wins'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Past Game Win Log */}
            {games.length > 0 && (
              <div className="mb-6">
                <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                  Game History ({games.length} games played)
                </h4>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {games.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-400">#{g.gameNumber}</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {g.gameName}
                        </span>
                      </div>
                      <span className="font-black text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <Trophy className="h-3 w-3" />
                        Winner: {g.winnerGroupName}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation Bottom Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('step2')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Step 2: Groups</span>
              </button>
            </div>
          </section>
        )}
      </main>

      {/* SUPABASE CLOUD DATABASE MODAL */}
      {showDbModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Supabase Cloud Database
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sync live across all phones, tablets, and computers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDbModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSupabaseConfig} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Project URL
                </label>
                <input
                  type="text"
                  required
                  value={dbUrl}
                  onChange={(e) => setDbUrl(e.target.value)}
                  placeholder="https://xyzproject.supabase.co"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Anon / Public API Key
                </label>
                <input
                  type="text"
                  required
                  value={dbKey}
                  onChange={(e) => setDbKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Status:
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    syncStatus === 'syncing'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : syncStatus === 'saved'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : syncStatus === 'error'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {syncStatus === 'syncing' && 'Saving to Cloud...'}
                  {syncStatus === 'saved' && 'Synced to Cloud'}
                  {syncStatus === 'error' && 'Sync Error (Check Table / RLS)'}
                  {syncStatus === 'idle' && (isCloudConnected ? 'Connected' : 'Local Only')}
                </span>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                {isCloudConnected && (
                  <button
                    type="button"
                    onClick={() => {
                      saveSupabaseConfig({ url: '', anonKey: '' });
                      setIsCloudConnected(false);
                      setDbUrl('');
                      setDbKey('');
                      setShowDbModal(false);
                    }}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 mr-auto"
                  >
                    Disconnect
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDbModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-extrabold text-white shadow-md hover:from-emerald-700 hover:to-teal-700"
                >
                  <CheckCircle className="h-3.5 w-3.5" />
                  Save & Connect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FINAL LIST CONFIRMATION MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Lock className="h-6 w-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Confirm Final List & Groups?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Making this the <strong>Final List</strong> will lock in all 26 family member counts ({totalMembers} members total) and finalize the color teams ({assignments.map(a => `${a.groupName} (${a.totalMembers})`).join(', ')}).
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              You can start recording official game wins immediately. If anyone else arrives later, you can unlock the list at any time.
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmFinalize}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-xs font-extrabold text-white shadow-md shadow-emerald-200 hover:from-emerald-700 hover:to-teal-700"
              >
                <CheckCircle className="h-4 w-4" />
                Yes, Make It Final!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
