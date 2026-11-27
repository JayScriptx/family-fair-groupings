export interface FamilyItem {
  id: string;
  name: string;
  count: number;
}

export interface ColorGroupConfig {
  id: string;
  name: string;      // e.g. "Red", "Blue", "Green", "White", "Yellow"
  bgClass: string;
  badgeClass: string;
  borderClass: string;
  textClass: string;
}

export interface GroupAssignment {
  groupId: string;
  groupName: string;
  colorConfig: ColorGroupConfig;
  families: Array<{
    familyId: string;
    familyName: string;
    count: number;
  }>;
  totalMembers: number;
}

export interface GameScoreRecord {
  id: string;
  gameNumber: number;
  gameName: string;
  winnerGroupId: string;
  winnerGroupName: string;
  points?: number; // Custom points (defaults to 1, or parsed from e.g. "Sack Race +3")
  timestamp: number;
}

export interface SimpleEventData {
  eventName: string;
  families: FamilyItem[];
  numGroups: number;
  assignments: GroupAssignment[];
  games: GameScoreRecord[];
  isFinalized: boolean; // Locks family list and groups once finalized
}
