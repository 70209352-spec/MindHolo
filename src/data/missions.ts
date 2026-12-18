import { MissionDef, MissionId, NeonAccentId, PlayerProgress, UpgradeDef } from "../types/game";

export const MISSIONS: MissionDef[] = [
  {
    id: "signal-grid",
    number: "01",
    title: "Signal Matrix",
    genre: "3D Pattern Memory",
    modeLabel: "Interactive 3D Grid",
    summary:
      "Memorize illuminated cubes across a 3D matrix, then reconstruct the exact pattern across 3 progressive waves.",
    howToPlay:
      "Watch the 3D cubes light up during the scan phase, then click each matching cube directly on the board.",
    guideSteps: [
      "Watch carefully as target 3D tiles light up in cyan for a few seconds.",
      "Once the tiles dim, click every tile that was lit on the 3D board.",
      "Clear all 3 progressive rounds before your shields run out.",
    ],
    guideExample:
      "If 5 tiles glow on a 4×4 board, memorize their row/column positions and click all 5 after they turn off.",
    baseRewardIp: 60,
  },
  {
    id: "vault-cipher",
    number: "02",
    title: "Vault Cipher",
    genre: "Logic Codebreaker",
    modeLabel: "3D Cipher Rings",
    summary:
      "Crack a 4-digit code using logical deduction while the 3D rings align as digits lock into place.",
    howToPlay:
      "Digits 1–6 appear once each. Test combinations and use Exact and Misplaced clues to solve the code.",
    guideSteps: [
      "Pick 4 unique digits from 1–6 and press Test Cipher Code.",
      "Exact means right digit in the right slot; Misplaced means right digit in the wrong slot.",
      "Use deduction from your Guess History to lock all 4 rings before attempts run out.",
    ],
    guideExample:
      "If 1 2 3 4 gives 1 Exact · 2 Misplaced, keep one digit in place and swap the others.",
    baseRewardIp: 80,
    unlockRequirement: "signal-grid",
  },
  {
    id: "nexus-paths",
    number: "03",
    title: "Grid Capture",
    genre: "Tactical Routing",
    modeLabel: "Interactive 3D Grid",
    summary:
      "Navigate a 6×6 3D board to collect high-value energy nodes while routing around hazard tiles.",
    howToPlay:
      "Click highlighted adjacent 3D tiles to score points (+1 standard, +3 bonus node, -2 hazard) and reach 20 points.",
    guideSteps: [
      "Click any tile on your first turn, then move to any highlighted adjacent tile (including diagonals).",
      "Aim for floating amber Bonus Nodes (+3 energy) and avoid red Hazards (-2 energy).",
      "Reach 20 total energy before running out of turns.",
    ],
    guideExample:
      "Route through 5 Bonus Nodes (+15) plus 5 normal tiles (+5) to hit 20 energy easily.",
    baseRewardIp: 100,
    unlockRequirement: "vault-cipher",
  },
  {
    id: "equation-rush",
    number: "04",
    title: "Target Math",
    genre: "Mental Arithmetic",
    modeLabel: "3D Core Backdrop",
    summary:
      "Combine four number tiles with +, -, and × to match four target values before the timer runs out.",
    howToPlay:
      "Select a number, pick an operator, and merge it with a second number until you hit the target value.",
    guideSteps: [
      "Click one number tile at the bottom, choose +, -, or ×, then click a second number tile to merge them.",
      "Keep merging until one of your tiles equals the Target Number at the top.",
      "Solve 4 target numbers before the countdown clock hits zero.",
    ],
    guideExample:
      "Target 22 with [4, 6, 3, 2]: merge 6 × 4 = 24, then merge 24 - 2 = 22.",
    baseRewardIp: 120,
    unlockRequirement: "nexus-paths",
  },
  {
    id: "knight-siege",
    number: "05",
    title: "Knight's Board",
    genre: "3D Chess Strategy",
    modeLabel: "Interactive 3D Board",
    summary:
      "Guide a 3D Knight across obstacles in L-shaped jumps to collect all 7 golden cores within your move limit.",
    howToPlay:
      "Click any highlighted legal knight square on the 3D board to leap and collect every core.",
    guideSteps: [
      "Your 3D Knight moves in standard chess L-shapes (2 squares one way + 1 square sideways).",
      "Highlighted cyan tiles show legal jumps; dark pillars block landing squares.",
      "Plan your path to capture all 7 amber cores within your move limit.",
    ],
    guideExample:
      "Use Hints to reveal the shortest L-jump toward the nearest core, or Shield for a 1-step slide.",
    baseRewardIp: 150,
    unlockRequirement: "equation-rush",
  },
  {
    id: "echo-sequence",
    number: "06",
    title: "Pulse Sequence",
    genre: "Working Memory",
    modeLabel: "Interactive 3D Grid",
    summary:
      "Watch a growing sequence of 3D tiles light up with distinct tones, then repeat the exact order across 4 rounds.",
    howToPlay:
      "Wait for the playback sequence to finish, then click the 3D tiles in the exact order they flashed.",
    guideSteps: [
      "Wait while the 3×3 3D board plays a sequence of lit tiles and musical tones.",
      "Once playback ends, click the 3D tiles in the exact same order.",
      "Complete all 4 rounds (4 to 7 steps long) without losing all shields.",
    ],
    guideExample:
      "If tiles flash Top-Left -> Center -> Bottom-Right, click those 3 in that exact order.",
    baseRewardIp: 170,
    unlockRequirement: "knight-siege",
  },
  {
    id: "lights-flip",
    number: "07",
    title: "Grid Alignment",
    genre: "Spatial Logic",
    modeLabel: "Interactive 3D Board",
    summary:
      "Align all 16 tiles on a 4×4 3D board where every click flips a tile and its four adjacent neighbors.",
    howToPlay:
      "Click any 3D tile to toggle it and its orthogonal neighbors until all 16 tiles glow green.",
    guideSteps: [
      "Clicking a tile flips its state (dark ↔ green) AND flips its up, down, left, and right neighbors.",
      "Turn all 16 tiles green simultaneously to clear each of the 3 stages.",
      "Clicking the same tile twice cancels itself out — use Hints if stuck.",
    ],
    guideExample:
      "If a single cross-shaped group of 5 dark tiles remains, click the center tile of that cross to solve it in 1 move.",
    baseRewardIp: 190,
    unlockRequirement: "echo-sequence",
  },
  {
    id: "prime-sort",
    number: "08",
    title: "Rule Filter",
    genre: "Numerical Logic",
    modeLabel: "Numbered 3D Grid",
    summary:
      "Scan 16 numbered 3D tiles and select only numbers matching the active math rule in ascending order.",
    howToPlay:
      "Check the active rule (Odd, Even, Multiples of 3, or Primes) and click matching 3D tiles from lowest to highest.",
    guideSteps: [
      "Read the round's math rule shown in the top-left status card.",
      "Click ONLY the numbered 3D tiles that match the rule, strictly from smallest to largest.",
      "Clear all 3 rule rounds before the timer or shields run out.",
    ],
    guideExample:
      "On Prime Numbers, skip 4, 6, 9, 12, 15 and click 2 -> 3 -> 5 -> 7 -> 11 -> 13 -> 17 -> 19.",
    baseRewardIp: 220,
    unlockRequirement: "lights-flip",
  },
  {
    id: "target-shot",
    number: "09",
    title: "Target Lock",
    genre: "3D Precision Shooter",
    modeLabel: "3D Shooting Range",
    summary:
      "Aim and fire pulse shots at floating 3D targets that match each wave's math or logic rule while avoiding decoys.",
    howToPlay:
      "Read the wave rule at the top, aim at matching floating 3D targets, and click to shoot them down.",
    guideSteps: [
      "Check the active wave rule at the top-left (e.g., Equals 12 or Prime Numbers).",
      "Aim your crosshair at matching floating 3D targets and click to fire a pulse shot.",
      "Clear all valid targets across 3 waves without hitting decoys.",
    ],
    guideExample:
      "When the rule says 'Shoot targets that equal 12', shoot 3×4, 6+6, and 18-6 while ignoring 5×3.",
    baseRewardIp: 200,
  },
  {
    id: "shadow-seek",
    number: "10",
    title: "Shadow Seek",
    genre: "3D Hide & Seek",
    modeLabel: "Interactive 3D Board",
    summary:
      "Track down hidden targets concealed behind 3D cover tiles using live proximity distance clues across 3 rounds.",
    howToPlay:
      "Click any cover tile on the 3D board to search. Empty tiles display the step distance (1 = right next to it!) to the nearest hidden target.",
    guideSteps: [
      "Click unsearched 3D cover tiles to peek underneath.",
      "Empty tiles show a number = how many grid steps away the nearest hidden target is (1 = hot, 2 = warm, 3+ = cold).",
      "Uncover every hidden target across 3 rounds before your searches run out.",
    ],
    guideExample:
      "If tile (Row 2, Col 2) shows '1', the hidden target is on one of its 4 orthogonal neighbors.",
    baseRewardIp: 210,
  },
  {
    id: "mirror-circuit",
    number: "11",
    title: "Mirror Matrix",
    genre: "3D Spatial Symmetry",
    modeLabel: "Interactive 3D Grid",
    summary:
      "Reconstruct mirrored and 180°-rotated circuit patterns from the left side of the 3D board onto the right side.",
    howToPlay:
      "Check the round's symmetry mode (Horizontal Mirror or 180° Point Mirror) and click the matching tiles on the right half.",
    guideSteps: [
      "The left half of the 3D board shows the fixed cyan pattern.",
      "Rounds 1–2 use Horizontal Mirror (left ↔ right); Round 3 uses 180° Point Mirror (flip both left ↔ right AND top ↔ bottom).",
      "Click every matching tile on the right half before time or shields run out.",
    ],
    guideExample:
      "On a 4×4 Horizontal Mirror, Row 1 Col 0 maps to Row 1 Col 3. On 180° Point Mirror, Row 0 Col 1 maps to Row 3 Col 2.",
    baseRewardIp: 230,
  },
  {
    id: "logic-sudoku",
    number: "12",
    title: "Logic Sudoku",
    genre: "3D Deduction Grid",
    modeLabel: "Numbered 3D Board",
    summary:
      "Solve three progressive 4×4 3D Sudoku puzzles where every row, column, and 2×2 corner box contains 1–4 once.",
    howToPlay:
      "Click an empty 3D tile to select it, then choose 1, 2, 3, or 4 at the bottom until all 16 tiles are filled.",
    guideSteps: [
      "Click any empty 3D tile ('·') on the 4×4 board to select it in cyan.",
      "Pick digit 1, 2, 3, or 4 from the bottom bar (or press keys 1–4) to place it.",
      "Every row, column, and 2×2 quadrant must hold 1, 2, 3, and 4 with zero duplicates across 3 puzzles.",
    ],
    guideExample:
      "If Row 1 already has 1, 3, 4, the remaining empty tile in Row 1 must be 2 — verify its column and 2×2 box too.",
    baseRewardIp: 250,
  },
];

export const MAX_TOTAL_STARS = MISSIONS.length * 3;

export const UPGRADES: UpgradeDef[] = [
  {
    id: "chrono",
    name: "Extra Time & Turns",
    subtitle: "Pacing Boost",
    description:
      "Adds extra preview time, additional turns on board missions, and more seconds on math rounds.",
    maxLevel: 3,
    costs: [40, 80, 140],
    levelEffects: [
      "+1 turn / +0.7s preview / +15s clock",
      "+2 turns / +1.4s preview / +30s clock",
      "+3 turns / +2.1s preview / +45s clock",
    ],
  },
  {
    id: "insight",
    name: "Tactical Hints",
    subtitle: "Board & Code Clues",
    description:
      "Grants usable hints during missions to highlight a target 3D tile, reveal a digit, or show a math step.",
    maxLevel: 3,
    costs: [45, 90, 150],
    levelEffects: [
      "1 hint per mission",
      "2 hints per mission",
      "3 hints per mission",
    ],
  },
  {
    id: "shield",
    name: "Mistake Shield",
    subtitle: "Error Protection",
    description:
      "Absorbs misclicks, empty guesses, hazard hits, or grants an emergency 1-step Knight slide.",
    maxLevel: 3,
    costs: [40, 85, 140],
    levelEffects: [
      "1 shield per mission",
      "2 shields per mission",
      "3 shields per mission",
    ],
  },
  {
    id: "amplifier",
    name: "Point Multiplier",
    subtitle: "Reward Bonus",
    description:
      "Increases Intel Points earned whenever you clear or replay missions.",
    maxLevel: 3,
    costs: [50, 95, 160],
    levelEffects: [
      "+25% Intel Points per mission",
      "+50% Intel Points per mission",
      "+100% Intel Points per mission",
    ],
  },
  {
    id: "starBoost",
    name: "Star Mastery",
    subtitle: "Per-Star Bonus",
    description:
      "Awards extra Intel Points for every Star earned when clearing any mission.",
    maxLevel: 3,
    costs: [45, 95, 160],
    levelEffects: [
      "+8 bonus IP per Star earned",
      "+16 bonus IP per Star earned",
      "+25 bonus IP per Star earned",
    ],
  },
  {
    id: "firstWin",
    name: "Discovery Bounty",
    subtitle: "First-Clear Bonus",
    description:
      "Grants a large one-time Intel Points reward the first time you clear each mission.",
    maxLevel: 3,
    costs: [55, 110, 180],
    levelEffects: [
      "+35 IP on first clear",
      "+75 IP on first clear",
      "+120 IP on first clear",
    ],
  },
  {
    id: "precision",
    name: "Score Surge",
    subtitle: "High-Score Boost",
    description:
      "Boosts your final mission score by a percentage to push higher personal records.",
    maxLevel: 3,
    costs: [40, 85, 150],
    levelEffects: [
      "+15% mission score",
      "+30% mission score",
      "+50% mission score",
    ],
  },
  {
    id: "salvage",
    name: "Retry Cushion",
    subtitle: "Recovery Payout",
    description:
      "Increases the share of Intel Points you keep even on failed mission attempts.",
    maxLevel: 3,
    costs: [35, 70, 120],
    levelEffects: [
      "Keep 40% base IP on fail",
      "Keep 60% base IP on fail",
      "Keep 80% base IP on fail",
    ],
  },
];

export const NEON_THEMES: Array<{
  id: NeonAccentId;
  name: string;
  requiredStars: number;
  primaryHex: number;
  secondaryHex: number;
  cssAccent: string;
  desc: string;
}> = [
  {
    id: "cyan",
    name: "Ice Cyan",
    requiredStars: 0,
    primaryHex: 0x22d3ee,
    secondaryHex: 0x64748b,
    cssAccent: "#22D3EE",
    desc: "Clean cool cyan accent",
  },
  {
    id: "magenta",
    name: "Soft Violet",
    requiredStars: 3,
    primaryHex: 0xc084fc,
    secondaryHex: 0x38bdf8,
    cssAccent: "#C084FC",
    desc: "Unlocked at 3+ Stars",
  },
  {
    id: "amber",
    name: "Warm Amber",
    requiredStars: 7,
    primaryHex: 0xf59e0b,
    secondaryHex: 0x10b981,
    cssAccent: "#F59E0B",
    desc: "Unlocked at 7+ Stars",
  },
  {
    id: "emerald",
    name: "Emerald Mint",
    requiredStars: 12,
    primaryHex: 0x10b981,
    secondaryHex: 0x38bdf8,
    cssAccent: "#10B981",
    desc: "Unlocked at 12+ Stars",
  },
  {
    id: "rose",
    name: "Rose Coral",
    requiredStars: 18,
    primaryHex: 0xf43f5e,
    secondaryHex: 0xf59e0b,
    cssAccent: "#F43F5E",
    desc: "Unlocked at 18+ Stars",
  },
];

export function getOperativeRank(totalStars: number): string {
  if (totalStars >= 24) return "Grandmaster";
  if (totalStars >= 14) return "Strategist";
  if (totalStars >= 5) return "Tactician";
  return "Beginner";
}

export function getTotalStars(progress: PlayerProgress): number {
  return Object.values(progress.missions).reduce(
    (sum, m) => sum + (m.bestStars || 0),
    0
  );
}

export function getMultiplierFactor(amplifierLevel: number): number {
  if (amplifierLevel === 1) return 1.25;
  if (amplifierLevel === 2) return 1.5;
  if (amplifierLevel >= 3) return 2.0;
  return 1.0;
}

export function getStarBonusIp(starBoostLevel: number): number {
  if (starBoostLevel === 1) return 8;
  if (starBoostLevel === 2) return 16;
  if (starBoostLevel >= 3) return 25;
  return 0;
}

export function getFirstClearBonusIp(firstWinLevel: number): number {
  if (firstWinLevel === 1) return 35;
  if (firstWinLevel === 2) return 75;
  if (firstWinLevel >= 3) return 120;
  return 0;
}

export function getPrecisionMultiplier(precisionLevel: number): number {
  if (precisionLevel === 1) return 1.15;
  if (precisionLevel === 2) return 1.3;
  if (precisionLevel >= 3) return 1.5;
  return 1.0;
}

export function getSalvageRatio(salvageLevel: number): number {
  if (salvageLevel === 1) return 0.4;
  if (salvageLevel === 2) return 0.6;
  if (salvageLevel >= 3) return 0.8;
  return 0.25;
}

export const INITIAL_PROGRESS: PlayerProgress = {
  playerName: "Commander",
  intelPoints: 25,
  upgrades: {
    chrono: 0,
    insight: 0,
    shield: 0,
    amplifier: 0,
    starBoost: 0,
    firstWin: 0,
    precision: 0,
    salvage: 0,
  },
  missions: {
    "signal-grid": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "vault-cipher": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "nexus-paths": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "equation-rush": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "knight-siege": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "echo-sequence": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "lights-flip": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "prime-sort": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "target-shot": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "shadow-seek": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "mirror-circuit": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
    "logic-sudoku": { passed: false, bestStars: 0, attempts: 0, bestScore: 0 },
  },
  neonTheme: "cyan",
  soundEnabled: true,
};

export function isMissionUnlocked(
  missionId: MissionId,
  progress: PlayerProgress
): boolean {
  const def = MISSIONS.find((m) => m.id === missionId);
  if (!def || !def.unlockRequirement) return true;
  return Boolean(progress.missions[def.unlockRequirement]?.passed);
}
