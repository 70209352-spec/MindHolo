export type GameState =
  | "TITLE_MENU"
  | "MISSION_MAP"
  | "PLAYING"
  | "ROUND_SUMMARY"
  | "UPGRADES";

export type MissionId =
  | "signal-grid"
  | "vault-cipher"
  | "nexus-paths"
  | "equation-rush"
  | "knight-siege"
  | "echo-sequence"
  | "lights-flip"
  | "prime-sort"
  | "target-shot"
  | "shadow-seek"
  | "mirror-circuit"
  | "logic-sudoku";

export type UpgradeId =
  | "chrono"
  | "insight"
  | "shield"
  | "amplifier"
  | "starBoost"
  | "firstWin"
  | "precision"
  | "salvage";

export type NeonAccentId = "cyan" | "magenta" | "amber" | "emerald" | "rose";

export interface UpgradeLevels {
  chrono: number; // 0..3
  insight: number; // 0..3
  shield: number; // 0..3
  amplifier: number; // 0..3
  starBoost: number; // 0..3
  firstWin: number; // 0..3
  precision: number; // 0..3
  salvage: number; // 0..3
}

export interface MissionRecord {
  passed: boolean;
  bestStars: number; // 0..3
  attempts: number;
  bestScore: number;
}

export interface PlayerProgress {
  playerName: string;
  intelPoints: number;
  upgrades: UpgradeLevels;
  missions: Record<MissionId, MissionRecord>;
  neonTheme: NeonAccentId;
  soundEnabled: boolean;
}

export interface MissionDef {
  id: MissionId;
  number: string;
  title: string;
  genre: string;
  modeLabel: string;
  summary: string;
  howToPlay: string;
  guideSteps: string[];
  guideExample: string;
  baseRewardIp: number;
  unlockRequirement?: MissionId;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  subtitle: string;
  description: string;
  maxLevel: number;
  costs: [number, number, number];
  levelEffects: [string, string, string];
}

export interface MissionOutcome {
  missionId: MissionId;
  passed: boolean;
  stars: number; // 0..3
  score: number;
  baseIpEarned: number;
  bonusIpEarned: number;
  summaryNote: string;
}

export type TileVisualState =
  | "idle"
  | "lit"
  | "found"
  | "wrong"
  | "hint"
  | "relay"
  | "hazard"
  | "claimed"
  | "wall"
  | "core"
  | "valid";

export interface Board3DCell {
  index: number;
  state: TileVisualState;
  label?: string;
}

export interface ShooterTarget3D {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  state: "active" | "hint" | "hit" | "wrong";
}

export interface Board3DDescriptor {
  kind: "ambient" | "grid" | "cipher" | "alchemy" | "knight" | "shooter";
  gridSize: number;
  cells: Board3DCell[];
  knightIndex?: number;
  cipherProgress?: number; // 0..4 locked rings
  alchemyPulse?: number; // increments when target solved
  shooterTargets?: ShooterTarget3D[];
}
