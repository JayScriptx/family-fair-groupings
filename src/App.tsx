import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle,
  Crown,
  Lock,
  Medal,
  Moon,
  MoveRight,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { FamilyItem, GameScoreRecord, GroupAssignment, SimpleEventData } from './types';
import { DEFAULT_COLOR_GROUPS, partitionFamiliesFairly } from './utils/fairBalancer';
import {
  broadcastEventState,
  fetchEventFromSupabase,
  pushEventToSupabase,
  subscribeToSupabaseChanges,
} from './utils/supabase';

const THEME_KEY = 'family_fair_theme_v5';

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

  // Late add family directly into a specific group
  const [showLateAddForm, setShowLateAddForm] = useState<boolean>(false);
  const [lateFamilyName, setLateFamilyName] = useState<string>('');
  const [lateFamilyCount, setLateFamilyCount] = useState<number>(3);
  const [lateTargetGroupId, setLateTargetGroupId] = useState<string>('');

  const [games, setGames] = useState<GameScoreRecord[]>([]);
  const [gameInputName, setGameInputName] = useState('Sack Race');
  const [selectedWinnerId, setSelectedWinnerId] = useState<string>('');

  // Confirmation Modals for Recording Win & Deleting Game
  const [showWinConfirmModal, setShowWinConfirmModal] = useState<boolean>(false);
  const [pendingWinData, setPendingWinData] = useState<{
    gameName: string;
    winnerGroupId: string;
    winnerGroupName: string;
    points: number;
  } | null>(null);
  const [gameToDelete, setGameToDelete] = useState<GameScoreRecord | null>(null);

  // Flag to prevent echo loops when remote updates arrive
  const isIncomingRemoteUpdate = useRef<boolean>(false);
  const hasInitialized = useRef<boolean>(false);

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

  // Apply incoming state from Supabase Cloud
  const applyRemoteState = (data: SimpleEventData) => {
    isIncomingRemoteUpdate.current = true;
    if (data.eventName !== undefined) setEventName(data.eventName);
    if (Array.isArray(data.families) && data.families.length > 0) {
      setFamilies(data.families);
    }
    if (data.numGroups !== undefined) setNumGroups(data.numGroups);
    if (Array.isArray(data.assignments) && data.assignments.length > 0) {
      setAssignments(data.assignments);
    }
    if (Array.isArray(data.games)) setGames(data.games);
    if (data.isFinalized !== undefined) setIsFinalized(data.isFinalized);

    setTimeout(() => {
      isIncomingRemoteUpdate.current = false;
    }, 400);
  };

  // Push state to Supabase database & broadcast to other devices
  const syncStateToCloud = (state: SimpleEventData) => {
    if (isIncomingRemoteUpdate.current) return;
    pushEventToSupabase(state).catch(() => {});
    broadcastEventState(state);
  };

  // 1. Initial Load: Fetch from Supabase Cloud first
  useEffect(() => {
    async function init() {
      try {
        const remote = await fetchEventFromSupabase();
        if (remote && Array.isArray(remote.families) && remote.families.length > 0) {
          applyRemoteState(remote);
        } else {
          // If database is currently empty, seed it with the 26 preloaded families!
          const defaultGroups = partitionFamiliesFairly(OFFICIAL_EVENT_FAMILIES, 3, false);
          const initialPayload: SimpleEventData = {
            eventName: 'Family Fair Games 2026',
            families: OFFICIAL_EVENT_FAMILIES,
            numGroups: 3,
            assignments: defaultGroups,
            games: [],
            isFinalized: false,
          };
          setFamilies(OFFICIAL_EVENT_FAMILIES);
          setAssignments(defaultGroups);
          syncStateToCloud(initialPayload);
        }
      } catch {
        const defaultGroups = partitionFamiliesFairly(OFFICIAL_EVENT_FAMILIES, 3, false);
        setFamilies(OFFICIAL_EVENT_FAMILIES);
        setAssignments(defaultGroups);
      } finally {
        hasInitialized.current = true;
      }
    }

    init();

    // 2. Realtime listener: Listen for any changes made by other devices
    const unsubscribe = subscribeToSupabaseChanges((updated) => {
      applyRemoteState(updated);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Update groups and sync
  const updateAndSync = (
    nextFamilies = families,
    nextGroups = numGroups,
    nextAssignments = assignments,
    nextGames = games,
    nextFinalized = isFinalized,
    nextEventName = eventName
  ) => {
    const payload: SimpleEventData = {
      eventName: nextEventName,
      families: nextFamilies,
      numGroups: nextGroups,
      assignments: nextAssignments,
      games: nextGames,
      isFinalized: nextFinalized,
    };
    syncStateToCloud(payload);
  };

  // Divide or rebalance groups
  const handleDivideFairly = (fams = families, groups = numGroups, isRebalance = false) => {
    if (isFinalized) return;
    const partitioned = partitionFamiliesFairly(fams, groups, isRebalance, DEFAULT_COLOR_GROUPS);
    setAssignments(partitioned);
    if (partitioned.length > 0) {
      setSelectedWinnerId(partitioned[0].groupId);
    }
    updateAndSync(fams, groups, partitioned);
  };

  // Add Family in Step 1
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
    if (window.confirm('Reset family list to the original 26 families?')) {
      const defaultGroups = partitionFamiliesFairly(OFFICIAL_EVENT_FAMILIES, numGroups, false);
      setIsFinalized(false);
      setFamilies(OFFICIAL_EVENT_FAMILIES);
      setAssignments(defaultGroups);
      setGames([]);
      updateAndSync(OFFICIAL_EVENT_FAMILIES, numGroups, defaultGroups, [], false);
    }
  };

  // Finalize confirmation
  const handleConfirmFinalize = () => {
    setIsFinalized(true);
    setShowConfirmModal(false);
    setActiveTab('step2');
    updateAndSync(families, numGroups, assignments, games, true);
  };

  // Unlock list
  const handleUnlockList = () => {
    if (window.confirm('Unlock the list? This allows editing families and re-balancing groups again.')) {
      setIsFinalized(false);
      updateAndSync(families, numGroups, assignments, games, false);
    }
  };

  // Move an existing family to a different group (syncs across all devices)
  const handleMoveFamilyToGroup = (familyId: string, targetGroupId: string) => {
    const updatedAssignments = assignments.map((g) => ({
      ...g,
      families: g.families.filter((f) => f.familyId !== familyId),
    }));

    let movedFamily: { familyId: string; familyName: string; count: number } | null = null;
    for (const g of assignments) {
      const match = g.families.find((f) => f.familyId === familyId);
      if (match) {
        movedFamily = match;
        break;
      }
    }

    if (!movedFamily) return;

    const targetGroup = updatedAssignments.find((g) => g.groupId === targetGroupId);
    if (targetGroup) {
      targetGroup.families.push(movedFamily);
    }

    for (const g of updatedAssignments) {
      g.totalMembers = g.families.reduce((sum, f) => sum + f.count, 0);
    }

    setAssignments(updatedAssignments);
    updateAndSync(families, numGroups, updatedAssignments);
  };

  // Add Family Directly to a Group
  const handleAddFamilyDirectlyToGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lateFamilyName.trim() || lateFamilyCount <= 0) return;

    const targetGroupId = lateTargetGroupId || (assignments[0] ? assignments[0].groupId : '');
    const newId = `fam-late-${Date.now()}`;
    const newFamily: FamilyItem = {
      id: newId,
      name: lateFamilyName.trim(),
      count: Number(lateFamilyCount),
    };

    const nextFamilies = [...families, newFamily];
    setFamilies(nextFamilies);

    const updatedAssignments = assignments.map((g) => {
      if (g.groupId === targetGroupId) {
        const nextFams = [
          ...g.families,
          { familyId: newId, familyName: newFamily.name, count: newFamily.count },
        ];
        return {
          ...g,
          families: nextFams,
          totalMembers: nextFams.reduce((sum, f) => sum + f.count, 0),
        };
      }
      return g;
    });

    setAssignments(updatedAssignments);
    setLateFamilyName('');
    setLateFamilyCount(3);
    setShowLateAddForm(false);
    updateAndSync(nextFamilies, numGroups, updatedAssignments);
  };

  // Prepare Record a Game Winner (parses points like "Sack Race +3" -> 3 points)
  const handleRecordWinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameInputName.trim()) return;
    const targetGroupId = selectedWinnerId || (assignments[0] ? assignments[0].groupId : '');
    const winnerGroup = assignments.find((g) => g.groupId === targetGroupId);
    if (!winnerGroup) return;

    // Detect if game name ends with +X (e.g. "Sack Race +3", "Tug of War +5", "Relay+2")
    const match = gameInputName.trim().match(/(.*?)(?:\s*\+(\d+))$/);
    let cleanGameName = gameInputName.trim();
    let points = 1;

    if (match) {
      cleanGameName = match[1].trim() || gameInputName.trim();
      points = parseInt(match[2], 10) || 1;
    }

    setPendingWinData({
      gameName: cleanGameName,
      winnerGroupId: winnerGroup.groupId,
      winnerGroupName: winnerGroup.groupName,
      points,
    });
    setShowWinConfirmModal(true);
  };

  // Confirm and save win
  const handleConfirmWin = () => {
    if (!pendingWinData) return;

    const newGameRecord: GameScoreRecord = {
      id: `game-${Date.now()}`,
      gameNumber: games.length + 1,
      gameName: pendingWinData.gameName,
      winnerGroupId: pendingWinData.winnerGroupId,
      winnerGroupName: pendingWinData.winnerGroupName,
      points: pendingWinData.points,
      timestamp: Date.now(),
    };

    const nextGames = [newGameRecord, ...games];
    setGames(nextGames);
    updateAndSync(families, numGroups, assignments, nextGames);

    setShowWinConfirmModal(false);
    setPendingWinData(null);
  };

  // Delete a specific game from history with confirmation
  const handleConfirmDeleteGame = () => {
    if (!gameToDelete) return;
    const nextGames = games.filter((g) => g.id !== gameToDelete.id);
    // Renumber remaining games nicely
    const renumbered = nextGames
      .slice()
      .reverse()
      .map((g, idx) => ({ ...g, gameNumber: idx + 1 }))
      .reverse();

    setGames(renumbered);
    updateAndSync(families, numGroups, assignments, renumbered);
    setGameToDelete(null);
  };

  // Reset scores (syncs across all devices)
  const handleResetScores = () => {
    if (window.confirm('Reset all recorded game scores? This will delete all game history and standings.')) {
      setGames([]);
      updateAndSync(families, numGroups, assignments, []);
    }
  };

  // Compute total points per group (sum of game points, default 1 point each)
  const groupPointsMap = games.reduce((acc, g) => {
    const pts = typeof g.points === 'number' && !isNaN(g.points) ? g.points : 1;
    acc[g.winnerGroupId] = (acc[g.winnerGroupId] || 0) + pts;
    return acc;
  }, {} as Record<string, number>);

  // Compute total wins count per group
  const groupWinsMap = games.reduce((acc, g) => {
    acc[g.winnerGroupId] = (acc[g.winnerGroupId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Sorted group standings (Champion, 1st Runner Up, 2nd Runner Up...) by Points first, then total wins
  const rankedGroups = [...assignments].sort((a, b) => {
    const ptsA = groupPointsMap[a.groupId] || 0;
    const ptsB = groupPointsMap[b.groupId] || 0;
    if (ptsB !== ptsA) return ptsB - ptsA;
    const winsA = groupWinsMap[a.groupId] || 0;
    const winsB = groupWinsMap[b.groupId] || 0;
    if (winsB !== winsA) return winsB - winsA;
    return b.totalMembers - a.totalMembers;
  });

  const totalMembers = families.reduce((sum, f) => sum + f.count, 0);

  return (
    <div className="min-h-screen bg-slate-100/70 pb-20 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100 overflow-x-hidden">
      {/* Top Header - Mobile Optimized with No Horizontal Overflow */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto max-w-6xl">
          {/* Main Top Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <input
                  type="text"
                  value={eventName}
                  onChange={(e) => {
                    setEventName(e.target.value);
                    updateAndSync(families, numGroups, assignments, games, isFinalized, e.target.value);
                  }}
                  className="text-base sm:text-lg font-black text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-amber-500 focus:outline-none dark:text-white truncate max-w-full"
                />
                {isFinalized && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    <Lock className="h-2.5 w-2.5" />
                    Locked
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {families.length} Families • {totalMembers} Members
              </p>
            </div>

            {/* Header Right Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {isFinalized ? (
                <button
                  type="button"
                  onClick={handleUnlockList}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <Unlock className="h-3 w-3" />
                  <span>Unlock</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  disabled={families.length === 0}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
                >
                  <Lock className="h-3 w-3" />
                  <span>Finalize</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
                title={darkMode ? 'Light mode' : 'Dark mode'}
              >
                {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
              </button>
            </div>
          </div>

          {/* STEP TABS - Full Width Mobile Segmented Control */}
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setActiveTab('step1')}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-1 text-xs font-bold transition truncate ${
                  activeTab === 'step1'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Users className="h-3 w-3 text-amber-600 shrink-0" />
                <span className="truncate">1. Families</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('step2')}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-1 text-xs font-bold transition truncate ${
                  activeTab === 'step2'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3 text-emerald-600 shrink-0" />
                <span className="truncate">2. Groups</span>
                {isFinalized && <Lock className="h-2.5 w-2.5 text-emerald-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('step3')}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 px-1 text-xs font-bold transition truncate ${
                  activeTab === 'step3'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Trophy className="h-3 w-3 text-rose-600 shrink-0" />
                <span className="truncate">3. Games</span>
                {games.length > 0 && (
                  <span className="rounded-full bg-amber-500 text-white text-[9px] px-1 py-0.2 font-black shrink-0">
                    {games.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 pt-4 sm:px-6 space-y-4">
        {/* STEP 1: ADD FAMILIES & MEMBERS COUNT */}
        {activeTab === 'step1' && (
          <section className={`rounded-2xl border p-4 sm:p-5 shadow-xs transition ${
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
                  Family & Member Counts ({families.length})
                </h2>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                {!isFinalized && (
                  <button
                    type="button"
                    onClick={handleResetToDefaultList}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline"
                  >
                    Reset List
                  </button>
                )}
                <div className="text-right">
                  <span className="text-xs text-slate-400">Total: </span>
                  <span className="text-sm font-black text-amber-600 dark:text-amber-400">
                    {totalMembers} members
                  </span>
                </div>
              </div>
            </div>

            {/* Add Family Inline Form */}
            {!isFinalized && (
              <form onSubmit={handleAddFamily} className="flex flex-col sm:flex-row gap-2 mb-4">
                <input
                  type="text"
                  required
                  value={newFamilyName}
                  onChange={(e) => setNewFamilyName(e.target.value)}
                  placeholder="Add Family Name"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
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
                      className="w-16 rounded-xl border border-slate-300 bg-white px-2 py-2 text-center text-sm font-bold text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-sm font-bold text-white shadow-xs hover:from-amber-600 hover:to-orange-700 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                </div>
              </form>
            )}

            {/* Families Pill List */}
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {families.map((fam) => (
                <div
                  key={fam.id}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold shadow-2xs dark:border-slate-800 dark:bg-slate-800/80"
                >
                  <span className="text-slate-800 dark:text-slate-200 font-bold">{fam.name}</span>
                  <div className="flex items-center gap-1 rounded-lg bg-white px-1.5 py-0.5 border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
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
                        className="w-7 text-center font-bold text-amber-600 outline-none dark:text-amber-400 bg-transparent"
                      />
                    )}
                    <span className="text-[10px] text-slate-400">m</span>
                  </div>
                  {!isFinalized && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFamily(fam.id)}
                      className="text-slate-400 hover:text-rose-500 transition ml-0.5"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Next Step Button */}
            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('step2')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:from-amber-600 hover:to-orange-700"
              >
                <span>Continue to Step 2: Groups</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 2: DIVIDE FAIRLY BY COLOR GROUPS */}
        {activeTab === 'step2' && (
          <section className={`rounded-2xl border p-4 sm:p-5 shadow-xs transition ${
            isFinalized
              ? 'border-emerald-300 bg-white dark:border-emerald-900/40 dark:bg-slate-900'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}>
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Step 2
                  </span>
                  {isFinalized && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5" />
                      Final Groups
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                  {isFinalized ? 'Official Tournament Groups' : 'Divide Fairly Into Color Groups'}
                </h2>
              </div>

              {/* Toolbar Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                {!isFinalized ? (
                  <>
                    <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                      {[2, 3, 4, 5].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleChangeGroupCount(count)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                            numGroups === count
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          {count}G
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleRebalanceClick}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95 transition"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Re-balance</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowLateAddForm(!showLateAddForm)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add Family to Group</span>
                  </button>
                )}
              </div>
            </div>

            {/* Late Add Family Form */}
            {isFinalized && showLateAddForm && (
              <form
                onSubmit={handleAddFamilyDirectlyToGroup}
                className="mb-4 p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/30 space-y-2.5 animate-in fade-in"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1">
                    <UserPlus className="h-3.5 w-3.5" />
                    Add Family to a Specific Group:
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLateAddForm(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={lateFamilyName}
                    onChange={(e) => setLateFamilyName(e.target.value)}
                    placeholder="Family Name (e.g. Lopez Family)"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500">Members:</span>
                    <input
                      type="number"
                      min="1"
                      required
                      value={lateFamilyCount}
                      onChange={(e) => setLateFamilyCount(Number(e.target.value))}
                      className="w-16 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500">Group:</span>
                    <select
                      value={lateTargetGroupId}
                      onChange={(e) => setLateTargetGroupId(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {assignments.map((g) => (
                        <option key={g.groupId} value={g.groupId}>
                          {g.groupName} ({g.totalMembers})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Insert Family</span>
                  </button>
                </div>
              </form>
            )}

            {/* Groups Display Grid */}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {assignments.map((group) => {
                const points = groupPointsMap[group.groupId] || 0;
                const wins = groupWinsMap[group.groupId] || 0;
                return (
                  <div
                    key={group.groupId}
                    className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 transition ${group.colorConfig.borderClass} ${group.colorConfig.bgClass}`}
                  >
                    <div>
                      {/* Group Header */}
                      <div className="mb-3 flex items-center justify-between border-b border-black/10 pb-2 dark:border-white/10">
                        <div>
                          <h3 className={`text-base sm:text-lg font-black ${group.colorConfig.textClass}`}>
                            {group.groupName}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {group.families.length} Families
                          </p>
                        </div>

                        <div className="text-right">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-black ${group.colorConfig.badgeClass}`}>
                            {group.totalMembers} Members
                          </span>
                          {points > 0 && (
                            <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              <Trophy className="h-3 w-3" />
                              {points} {points === 1 ? 'pt' : 'pts'} ({wins} {wins === 1 ? 'win' : 'wins'})
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Families Inside This Group */}
                      <div className="space-y-1">
                        {group.families.map((f) => (
                          <div
                            key={f.familyId}
                            className="flex items-center justify-between rounded-xl bg-white/80 px-2.5 py-1.5 text-xs font-semibold shadow-2xs dark:bg-slate-900/80 gap-1.5"
                          >
                            <span className="text-slate-800 dark:text-slate-200 truncate font-bold flex-1">
                              {f.familyName}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                              {f.count}
                            </span>

                            {/* Move Family Dropdown */}
                            <div className="relative shrink-0 flex items-center gap-0.5">
                              <select
                                title={`Move ${f.familyName} to another group`}
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleMoveFamilyToGroup(f.familyId, e.target.value);
                                  }
                                }}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                              >
                                <option value="">Move...</option>
                                {assignments
                                  .filter((tg) => tg.groupId !== group.groupId)
                                  .map((tg) => (
                                    <option key={tg.groupId} value={tg.groupId}>
                                      Move to {tg.groupName}
                                    </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
                                title="Move to another group"
                              >
                                <MoveRight className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Navigation Bottom Footer */}
            <div className="mt-6 pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2 justify-between dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('step1')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Step 1</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('step3')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-700"
              >
                <span>Continue to Step 3: Games</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: PLAY GAMES & RECORD WINNERS */}
        {activeTab === 'step3' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-extrabold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                  Step 3
                </span>
                <h2 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                  Play Games & Record Group Wins
                </h2>
              </div>

              {games.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetScores}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Scores</span>
                </button>
              )}
            </div>

            {/* Quick Record Winner Form */}
            <form onSubmit={handleRecordWinSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 mb-5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Game Name
                  </label>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                    Tip: type "+3" for 3 points (e.g. Sack Race +3)
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={gameInputName}
                  onChange={(e) => setGameInputName(e.target.value)}
                  placeholder="e.g. Sack Race, or Sack Race +3 for 3 points"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="sm:w-48">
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
                      {g.groupName} ({g.totalMembers})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:from-amber-600 hover:to-orange-700 shrink-0"
              >
                <Trophy className="h-4 w-4" />
                <span>Record Win!</span>
              </button>
            </form>

            {/* Live Standings Leaderboard & Podium */}
            <div className="mb-6 space-y-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Official Tournament Standings
                </h3>
              </div>

              {/* Podium Display (Champion, 1st, 2nd) */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {rankedGroups.map((grp, rankIdx) => {
                  const points = groupPointsMap[grp.groupId] || 0;
                  const wins = groupWinsMap[grp.groupId] || 0;
                  const isChampion = rankIdx === 0 && points > 0;
                  const isSecond = rankIdx === 1;
                  const isThird = rankIdx === 2;

                  let rankTitle = `Rank #${rankIdx + 1}`;
                  let rankBadgeBg = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
                  let icon = <Award className="h-3.5 w-3.5" />;

                  if (isChampion) {
                    rankTitle = 'CHAMPION';
                    rankBadgeBg = 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border-amber-300 dark:border-amber-600 font-black';
                    icon = <Crown className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
                  } else if (isSecond) {
                    rankTitle = '1st Place';
                    rankBadgeBg = 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200 font-bold';
                    icon = <Medal className="h-3.5 w-3.5 text-slate-500 dark:text-slate-300" />;
                  } else if (isThird) {
                    rankTitle = '2nd Place';
                    rankBadgeBg = 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300 font-bold';
                    icon = <Medal className="h-3.5 w-3.5 text-amber-700 dark:text-amber-500" />;
                  }

                  return (
                    <div
                      key={grp.groupId}
                      className={`relative flex flex-col justify-between rounded-2xl border-2 p-3 sm:p-4 transition ${
                        isChampion
                          ? 'border-amber-400 ring-2 ring-amber-400/50 bg-amber-50/40 dark:border-amber-500 dark:bg-amber-950/20 shadow-md'
                          : `${grp.colorConfig.borderClass} ${grp.colorConfig.bgClass}`
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${rankBadgeBg}`}>
                            {icon}
                            <span>{rankTitle}</span>
                          </span>
                          <span className="text-[11px] font-bold text-slate-400">
                            {grp.totalMembers} players
                          </span>
                        </div>

                        <h4 className={`text-base sm:text-lg font-black ${grp.colorConfig.textClass}`}>
                          {grp.groupName}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {grp.families.length} families
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          {wins} {wins === 1 ? 'game won' : 'games won'}:
                        </span>
                        <div className="text-xl font-black text-slate-900 dark:text-white">
                          {points} {points === 1 ? 'Point' : 'Points'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Past Game Win Log with Delete button */}
            {games.length > 0 && (
              <div className="mb-5">
                <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                  Game History ({games.length})
                </h4>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {games.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-2xs dark:border-slate-800 dark:bg-slate-900 gap-2"
                    >
                      <div className="flex items-center gap-2 truncate flex-1">
                        <span className="font-bold text-slate-400 shrink-0">#{g.gameNumber}</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {g.gameName}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-amber-600 dark:text-amber-400 flex items-center gap-1 text-[11px]">
                          <Trophy className="h-3 w-3" />
                          {g.winnerGroupName}
                          <span className="ml-1 rounded-full bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                            +{typeof g.points === 'number' && !isNaN(g.points) ? g.points : 1} {g.points === 1 ? 'pt' : 'pts'}
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={() => setGameToDelete(g)}
                          title={`Delete ${g.gameName} record`}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation Bottom Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('step2')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Step 2</span>
              </button>
            </div>
          </section>
        )}
      </main>

      {/* FINAL LIST CONFIRMATION MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Lock className="h-5 w-5" />
            </div>

            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Confirm Final List & Groups?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Making this the <strong>Final List</strong> will lock in the current tournament groups ({assignments.map(a => `${a.groupName} (${a.totalMembers})`).join(', ')}).
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              Even after locking, you can still <strong>manually move any family</strong> between groups or <strong>insert a late-arriving family</strong> into any group at any time!
            </p>

            <div className="mt-5 flex justify-end gap-2">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-emerald-200 hover:from-emerald-700 hover:to-teal-700"
              >
                <CheckCircle className="h-4 w-4" />
                Yes, Make It Final!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RECORD WIN CONFIRMATION MODAL */}
      {showWinConfirmModal && pendingWinData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
              <Trophy className="h-5 w-5" />
            </div>

            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Confirm Game Winner?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Record <strong>{pendingWinData.winnerGroupName}</strong> as the winner of <strong>{pendingWinData.gameName}</strong> (<strong>+{pendingWinData.points} {pendingWinData.points === 1 ? 'Point' : 'Points'}</strong>)?
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              This will award +{pendingWinData.points} {pendingWinData.points === 1 ? 'point' : 'points'} to {pendingWinData.winnerGroupName} and update the tournament standings across all devices.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowWinConfirmModal(false);
                  setPendingWinData(null);
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmWin}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2 text-xs font-extrabold text-white shadow-md hover:from-amber-600 hover:to-orange-700"
              >
                <Trophy className="h-4 w-4" />
                Yes, Record Win!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE GAME HISTORY CONFIRMATION MODAL */}
      {gameToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
              <Trash2 className="h-5 w-5" />
            </div>

            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Delete Game Record?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Are you sure you want to remove <strong>Game #{gameToDelete.gameNumber}: {gameToDelete.gameName}</strong> (Won by {gameToDelete.winnerGroupName})?
            </p>
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              This will deduct {typeof gameToDelete.points === 'number' && !isNaN(gameToDelete.points) ? gameToDelete.points : 1} {gameToDelete.points === 1 ? 'point' : 'points'} from {gameToDelete.winnerGroupName} and recalculate the standings.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGameToDelete(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteGame}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-extrabold text-white shadow-md hover:bg-rose-700"
              >
                <Trash2 className="h-4 w-4" />
                Yes, Delete Game
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
