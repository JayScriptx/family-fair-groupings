import type { ColorGroupConfig, FamilyItem, GroupAssignment } from '../types';

export const DEFAULT_COLOR_GROUPS: ColorGroupConfig[] = [
  {
    id: 'grp-red',
    name: 'Red Team',
    bgClass: 'bg-rose-500/10 dark:bg-rose-950/30',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200 border-rose-300 dark:border-rose-800',
    borderClass: 'border-rose-400 dark:border-rose-700',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'grp-blue',
    name: 'Blue Team',
    bgClass: 'bg-blue-500/10 dark:bg-blue-950/30',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200 border-blue-300 dark:border-blue-800',
    borderClass: 'border-blue-400 dark:border-blue-700',
    textClass: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'grp-green',
    name: 'Green Team',
    bgClass: 'bg-emerald-500/10 dark:bg-emerald-950/30',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
    borderClass: 'border-emerald-400 dark:border-emerald-700',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'grp-yellow',
    name: 'Yellow Team',
    bgClass: 'bg-amber-500/10 dark:bg-amber-950/30',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border-amber-300 dark:border-amber-800',
    borderClass: 'border-amber-400 dark:border-amber-700',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'grp-white',
    name: 'White Team',
    bgClass: 'bg-slate-100 dark:bg-slate-800/60',
    badgeClass: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600',
    borderClass: 'border-slate-400 dark:border-slate-600',
    textClass: 'text-slate-700 dark:text-slate-300',
  },
  {
    id: 'grp-orange',
    name: 'Orange Team',
    bgClass: 'bg-orange-500/10 dark:bg-orange-950/30',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-900/60 dark:text-orange-200 border-orange-300 dark:border-orange-800',
    borderClass: 'border-orange-400 dark:border-orange-700',
    textClass: 'text-orange-600 dark:text-orange-400',
  },
  {
    id: 'grp-purple',
    name: 'Purple Team',
    bgClass: 'bg-purple-500/10 dark:bg-purple-950/30',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200 border-purple-300 dark:border-purple-800',
    borderClass: 'border-purple-400 dark:border-purple-700',
    textClass: 'text-purple-600 dark:text-purple-400',
  },
];

/**
 * Fair Balanced Partitioning with Multi-Seed Search:
 * Finds the combination of families per group that minimizes the difference
 * between group sizes (fairest possible division).
 * If randomTieBreak is true (such as when the user clicks Re-balance),
 * it shuffles equal-sized families to give fresh, fair alternative pairings!
 */
export function partitionFamiliesFairly(
  families: FamilyItem[],
  numGroups: number,
  randomTieBreak = false,
  customConfigs?: ColorGroupConfig[]
): GroupAssignment[] {
  if (numGroups <= 0) return [];
  const configs = customConfigs || DEFAULT_COLOR_GROUPS;

  const validFamilies = families.filter((f) => f.count > 0);
  if (validFamilies.length === 0) {
    return Array.from({ length: numGroups }, (_, i) => {
      const cfg = configs[i] || configs[configs.length - 1];
      return {
        groupId: cfg.id,
        groupName: cfg.name,
        colorConfig: cfg,
        families: [],
        totalMembers: 0,
      };
    });
  }

  // Helper to run one greedy partitioning pass given an order of families
  const runGreedy = (orderedFamilies: FamilyItem[]) => {
    const buckets = Array.from({ length: numGroups }, (_, i) => {
      const cfg = configs[i] || configs[configs.length - 1];
      return {
        groupId: cfg.id,
        groupName: cfg.name,
        colorConfig: cfg,
        families: [] as Array<{ familyId: string; familyName: string; count: number }>,
        totalMembers: 0,
      };
    });

    for (const fam of orderedFamilies) {
      // Find bucket with lowest totalMembers
      let minIdx = 0;
      for (let i = 1; i < buckets.length; i++) {
        if (buckets[i].totalMembers < buckets[minIdx].totalMembers) {
          minIdx = i;
        } else if (
          randomTieBreak &&
          buckets[i].totalMembers === buckets[minIdx].totalMembers &&
          Math.random() > 0.5
        ) {
          minIdx = i;
        }
      }
      buckets[minIdx].families.push({
        familyId: fam.id,
        familyName: fam.name,
        count: fam.count,
      });
      buckets[minIdx].totalMembers += fam.count;
    }

    const counts = buckets.map((b) => b.totalMembers);
    const maxDiff = Math.max(...counts) - Math.min(...counts);
    return { buckets, maxDiff };
  };

  // Base sorted list (largest family first)
  let baseList = [...validFamilies].sort((a, b) => b.count - a.count);

  if (!randomTieBreak) {
    return runGreedy(baseList).buckets;
  }

  // When clicking Re-balance: run multiple random tie-break passes to find optimal, fresh arrangements
  let best = runGreedy(baseList);

  for (let trial = 0; trial < 15; trial++) {
    // Jitter order of families with similar/equal counts
    const shuffled = [...validFamilies].sort((a, b) => {
      if (a.count === b.count) return Math.random() - 0.5;
      return b.count - a.count + (Math.random() * 0.4 - 0.2);
    });
    const attempt = runGreedy(shuffled);
    // Prefer solutions that minimize maximum member count difference
    if (attempt.maxDiff <= best.maxDiff) {
      best = attempt;
    }
  }

  return best.buckets;
}
