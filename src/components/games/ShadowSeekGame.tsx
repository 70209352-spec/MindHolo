import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Compass, RotateCcw, Shield, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface ShadowSeekGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

interface RoundConfig {
  size: number;
  targets: number;
  walls: number;
  label: string;
}

const ROUNDS: RoundConfig[] = [
  { size: 5, targets: 2, walls: 4, label: "Round 1 · 5×5 Cover Grid" },
  { size: 5, targets: 3, walls: 5, label: "Round 2 · 5×5 Cover Grid" },
  { size: 6, targets: 3, walls: 6, label: "Round 3 · 6×6 Cover Grid" },
];

interface RoundSetup {
  walls: number[];
  targets: number[];
}

function createRoundSetup(cfg: RoundConfig): RoundSetup {
  const total = cfg.size * cfg.size;
  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const walls = indices.slice(0, cfg.walls);
  const targets = indices.slice(cfg.walls, cfg.walls + cfg.targets);
  return { walls, targets };
}

function manhattanDist(a: number, b: number, size: number): number {
  const ar = Math.floor(a / size);
  const ac = a % size;
  const br = Math.floor(b / size);
  const bc = b % size;
  return Math.abs(ar - br) + Math.abs(ac - bc);
}

export const ShadowSeekGame: React.FC<ShadowSeekGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [setup, setSetup] = useState<RoundSetup>(() => createRoundSetup(ROUNDS[0]));
  const [foundTargets, setFoundTargets] = useState<number[]>([]);
  const [searchedCells, setSearchedCells] = useState<number[]>([]);
  const [scansLeft, setScansLeft] = useState(22 + upgrades.chrono * 3);
  const [shieldsLeft, setShieldsLeft] = useState(upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    "Click cover tiles on the 3D board to find hidden targets using distance clues."
  );

  const round = ROUNDS[roundIdx];

  const remainingTargets = useMemo(
    () => setup.targets.filter((t) => !foundTargets.includes(t)),
    [foundTargets, setup.targets]
  );

  const handleTileClick = useCallback(
    (idx: number) => {
      if (scansLeft <= 0) return;
      if (setup.walls.includes(idx)) return;
      if (foundTargets.includes(idx) || searchedCells.includes(idx)) return;

      const isTarget = setup.targets.includes(idx);

      if (isTarget) {
        soundFx.success(soundEnabled);
        const nextFound = [...foundTargets, idx];
        const nextScore = score + 35;
        setFoundTargets(nextFound);
        setScore(nextScore);
        if (hintCell === idx) setHintCell(null);

        const nextRemaining = setup.targets.filter((t) => !nextFound.includes(t));

        if (nextRemaining.length === 0) {
          if (roundIdx + 1 >= ROUNDS.length) {
            soundFx.victory(soundEnabled);
            const stars = scansLeft >= 8 ? 3 : scansLeft >= 3 ? 2 : 1;
            onComplete({
              missionId: "shadow-seek",
              passed: true,
              stars,
              score: nextScore + scansLeft * 12,
              summaryNote: `Found every hidden target across all ${ROUNDS.length} rounds with ${scansLeft} searches left.`,
            });
            return;
          }

          const nextRoundIdx = roundIdx + 1;
          setStatusMsg(`Round ${nextRoundIdx} cleared! Generating new hiding spots...`);
          window.setTimeout(() => {
            setRoundIdx(nextRoundIdx);
            setSetup(createRoundSetup(ROUNDS[nextRoundIdx]));
            setFoundTargets([]);
            setSearchedCells([]);
            setHintCell(null);
            setStatusMsg(
              `Round ${nextRoundIdx + 1}: Locate ${ROUNDS[nextRoundIdx].targets} hidden targets.`
            );
          }, 600);
          return;
        }

        setStatusMsg(
          `Found a hidden target! ${nextRemaining.length} still hiding — clues updated.`
        );
        return;
      }

      // Empty hiding spot -> calculate distance to nearest remaining target
      const dist = Math.min(
        ...remainingTargets.map((t) => manhattanDist(idx, t, round.size))
      );

      let nextScans = scansLeft - 1;
      let nextShields = shieldsLeft;
      let shieldUsed = false;

      if (dist >= 3 && shieldsLeft > 0) {
        nextScans = scansLeft;
        nextShields = shieldsLeft - 1;
        shieldUsed = true;
      }

      const nextSearched = [...searchedCells, idx];
      setSearchedCells(nextSearched);
      setScansLeft(nextScans);
      setShieldsLeft(nextShields);

      if (nextScans <= 0) {
        soundFx.error(soundEnabled);
        onComplete({
          missionId: "shadow-seek",
          passed: false,
          stars: 0,
          score,
          summaryNote: `Out of searches on Round ${roundIdx + 1}/${ROUNDS.length}.`,
        });
        return;
      }

      soundFx.click(soundEnabled);
      if (dist === 1) {
        setStatusMsg("Hot (1 step)! A hidden target is right next to this tile.");
      } else if (dist === 2) {
        setStatusMsg("Warm (2 steps away from the nearest hidden target).");
      } else {
        setStatusMsg(
          shieldUsed
            ? `Cold (${dist} steps away) — Shield protected your search turn!`
            : `Cold (${dist} steps away from the nearest hidden target).`
        );
      }
    },
    [
      foundTargets,
      hintCell,
      onComplete,
      remainingTargets,
      round.size,
      roundIdx,
      scansLeft,
      score,
      searchedCells,
      setup.targets,
      setup.walls,
      shieldsLeft,
      soundEnabled,
    ]
  );

  const handleRef = useRef(handleTileClick);
  handleRef.current = handleTileClick;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const total = round.size * round.size;
    const cells: Board3DCell[] = Array.from({ length: total }, (_, idx) => {
      if (setup.walls.includes(idx)) {
        return { index: idx, state: "wall" };
      }
      if (foundTargets.includes(idx)) {
        return { index: idx, state: "found", label: "✓" };
      }
      if (hintCell === idx) {
        return { index: idx, state: "hint" };
      }
      if (searchedCells.includes(idx) && remainingTargets.length > 0) {
        const dist = Math.min(
          ...remainingTargets.map((t) => manhattanDist(idx, t, round.size))
        );
        const heatState = dist === 1 ? "lit" : dist === 2 ? "valid" : "idle";
        return { index: idx, state: heatState, label: String(dist) };
      }
      return { index: idx, state: "idle" };
    });

    return {
      kind: "grid",
      gridSize: round.size,
      cells,
    };
  }, [
    foundTargets,
    hintCell,
    remainingTargets,
    round.size,
    searchedCells,
    setup.walls,
  ]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0 || remainingTargets.length === 0) return;
    soundFx.hint(soundEnabled);
    setHintCell(remainingTargets[0]);
    setHintsLeft((h) => h - 1);
    setStatusMsg("Hint spotlighted a hidden target in amber — click it to uncover.");
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1">
        <div className="text-xs text-cyan-400 font-medium">
          {round.label} · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
            {foundTargets.length}/{setup.targets.length} Found
          </div>
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {scansLeft} searches · {shieldsLeft} shields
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
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-200 min-w-0">
              <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">{statusMsg}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400 mr-1">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                {shieldsLeft}
              </span>
              <button
                type="button"
                disabled={hintsLeft <= 0}
                onClick={handleUseHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Hint ({hintsLeft})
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
