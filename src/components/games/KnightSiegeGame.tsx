import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Shield, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface KnightSiegeGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

const BOARD_SIZE = 6;
const TOTAL_CORES = 7;

interface BoardSetup {
  cores: number[];
  walls: number[];
}

function getKnightNeighbors(idx: number, walls: number[]): number[] {
  const r = Math.floor(idx / BOARD_SIZE);
  const c = idx % BOARD_SIZE;
  const deltas = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  const res: number[] = [];
  for (const [dr, dc] of deltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
      const next = nr * BOARD_SIZE + nc;
      if (!walls.includes(next)) {
        res.push(next);
      }
    }
  }
  return res;
}

function getOrthoNeighbors(idx: number, walls: number[]): number[] {
  const r = Math.floor(idx / BOARD_SIZE);
  const c = idx % BOARD_SIZE;
  const deltas = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const res: number[] = [];
  for (const [dr, dc] of deltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
      const next = nr * BOARD_SIZE + nc;
      if (!walls.includes(next)) {
        res.push(next);
      }
    }
  }
  return res;
}

function createCitadelBoard(): BoardSetup {
  const start = 0;
  const candidates = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => i).filter(
    (i) => i !== start
  );

  for (let attempt = 0; attempt < 25; attempt++) {
    const shuffled = [...candidates];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const walls = shuffled.slice(0, 5);
    const cores = shuffled.slice(5, 5 + TOTAL_CORES);

    const visited = new Set<number>([start]);
    const queue = [start];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of getKnightNeighbors(curr, walls)) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    if (cores.every((c) => visited.has(c))) {
      return { cores, walls };
    }
  }

  return {
    walls: [7, 14, 19, 22, 28],
    cores: [4, 9, 15, 17, 21, 26, 31],
  };
}

function findOptimalNextStep(
  start: number,
  walls: number[],
  remainingCores: number[]
): number | null {
  if (remainingCores.length === 0) return null;
  const coreSet = new Set(remainingCores);
  const visited = new Set<number>([start]);
  const parent = new Map<number, number>();
  const queue = [start];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (coreSet.has(curr) && curr !== start) {
      let step = curr;
      while (parent.get(step) !== start && parent.has(step)) {
        step = parent.get(step)!;
      }
      return step;
    }
    for (const next of getKnightNeighbors(curr, walls)) {
      if (!visited.has(next)) {
        visited.add(next);
        parent.set(next, curr);
        queue.push(next);
      }
    }
  }
  return null;
}

export const KnightSiegeGame: React.FC<KnightSiegeGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [setup] = useState<BoardSetup>(() => createCitadelBoard());
  const [remainingCores, setRemainingCores] = useState<number[]>(setup.cores);
  const [knightPos, setKnightPos] = useState(0);
  const [score, setScore] = useState(0);
  const [turnsLeft, setTurnsLeft] = useState(17 + upgrades.chrono * 2);
  const [shieldsLeft, setShieldsLeft] = useState(upgrades.shield);
  const [slideArmed, setSlideArmed] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintTarget, setHintTarget] = useState<number | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    "Click a highlighted tile to move your 3D Knight toward the amber cores."
  );

  const validMoves = useMemo(() => {
    return slideArmed
      ? getOrthoNeighbors(knightPos, setup.walls)
      : getKnightNeighbors(knightPos, setup.walls);
  }, [knightPos, setup.walls, slideArmed]);

  const handleMove = useCallback(
    (targetIdx: number) => {
      if (!validMoves.includes(targetIdx)) return;

      const usedSlide = slideArmed;
      setSlideArmed(false);
      if (usedSlide) setShieldsLeft((s) => s - 1);
      setHintTarget(null);

      const collected = remainingCores.includes(targetIdx);
      const nextCores = collected
        ? remainingCores.filter((c) => c !== targetIdx)
        : remainingCores;

      const nextScore = score + (collected ? 35 : 0);
      const nextTurns = turnsLeft - 1;

      setKnightPos(targetIdx);
      setRemainingCores(nextCores);
      setScore(nextScore);
      setTurnsLeft(nextTurns);

      if (collected) {
        soundFx.success(soundEnabled);
      } else {
        soundFx.click(soundEnabled);
      }

      if (nextCores.length === 0) {
        soundFx.victory(soundEnabled);
        const stars = nextTurns >= 5 ? 3 : nextTurns >= 2 ? 2 : 1;
        onComplete({
          missionId: "knight-siege",
          passed: true,
          stars,
          score: nextScore + nextTurns * 15,
          summaryNote: `Collected all ${TOTAL_CORES} cores with ${nextTurns} moves remaining.`,
        });
        return;
      }

      if (nextTurns <= 0) {
        soundFx.error(soundEnabled);
        onComplete({
          missionId: "knight-siege",
          passed: false,
          stars: 0,
          score: nextScore,
          summaryNote: `Collected ${TOTAL_CORES - nextCores.length}/${TOTAL_CORES} cores before moves ran out.`,
        });
        return;
      }

      setStatusMsg(
        collected
          ? `Core captured! ${nextCores.length} remaining.`
          : "Knight repositioned — choose next L-jump."
      );
    },
    [onComplete, remainingCores, score, slideArmed, soundEnabled, turnsLeft, validMoves]
  );

  const handleRef = useRef(handleMove);
  handleRef.current = handleMove;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const cells: Board3DCell[] = Array.from(
      { length: BOARD_SIZE * BOARD_SIZE },
      (_, idx) => {
        if (setup.walls.includes(idx)) return { index: idx, state: "wall" };
        if (hintTarget === idx) return { index: idx, state: "hint" };
        if (remainingCores.includes(idx)) return { index: idx, state: "core" };
        if (validMoves.includes(idx)) return { index: idx, state: "valid" };
        return { index: idx, state: "idle" };
      }
    );

    return {
      kind: "knight",
      gridSize: BOARD_SIZE,
      cells,
      knightIndex: knightPos,
    };
  }, [hintTarget, knightPos, remainingCores, setup.walls, validMoves]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0) return;
    const nextBest = findOptimalNextStep(knightPos, setup.walls, remainingCores);
    if (nextBest === null) return;
    soundFx.hint(soundEnabled);
    setHintTarget(nextBest);
    setHintsLeft((h) => h - 1);
    setStatusMsg("Hint highlighted the shortest knight jump in amber.");
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1">
        <div className="text-xs text-cyan-400 font-medium">
          Knight&rsquo;s Board · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-lg font-bold text-amber-400 tabular-nums">
            {TOTAL_CORES - remainingCores.length}/{TOTAL_CORES} Cores
          </div>
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {turnsLeft} moves left
          </span>
        </div>
      </div>

      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,780px)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="px-3.5 py-1 text-[11px] font-medium rounded-t-lg border border-b-0 border-slate-800 bg-[#111827]/94 text-slate-300 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? "▴ Show Controls" : "▾ Hide Controls"}
        </button>

        {!dockCollapsed && (
          <div className="w-full rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm text-slate-200 truncate">
              {statusMsg}
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={shieldsLeft <= 0}
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setSlideArmed((s) => !s);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                  slideArmed
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                {slideArmed ? "Slide Armed" : `1-Step Slide (${shieldsLeft})`}
              </button>
              <button
                type="button"
                disabled={hintsLeft <= 0}
                onClick={handleUseHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Best Jump ({hintsLeft})
              </button>
              <button
                type="button"
                onClick={onResetCamera}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Center View
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
