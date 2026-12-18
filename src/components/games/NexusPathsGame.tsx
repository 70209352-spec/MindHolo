import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Shield, Sparkles, Zap } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface NexusPathsGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

type CellKind = "standard" | "relay" | "hazard";

interface GridCell {
  kind: CellKind;
  claimed: boolean;
}

const GRID_SIZE = 6;
const TARGET_ENERGY = 20;

function createPowerGrid(): GridCell[] {
  const cells: GridCell[] = Array.from({ length: GRID_SIZE * GRID_SIZE }, () => ({
    kind: "standard",
    claimed: false,
  }));

  const indices = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  indices.slice(0, 7).forEach((idx) => {
    cells[idx].kind = "relay";
  });
  indices.slice(7, 13).forEach((idx) => {
    cells[idx].kind = "hazard";
  });

  return cells;
}

function getAdjacentIndices(index: number): number[] {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  const neighbors: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
        neighbors.push(nr * GRID_SIZE + nc);
      }
    }
  }
  return neighbors;
}

export const NexusPathsGame: React.FC<NexusPathsGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [grid, setGrid] = useState<GridCell[]>(() => createPowerGrid());
  const [lastIndex, setLastIndex] = useState<number | null>(null);
  const [energy, setEnergy] = useState(0);
  const [turnsLeft, setTurnsLeft] = useState(13 + upgrades.chrono * 2);
  const [shieldsLeft, setShieldsLeft] = useState(upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    `Click any 3D tile to begin routing toward ${TARGET_ENERGY} energy.`
  );

  const validMoves = useMemo(() => {
    if (lastIndex === null) {
      return grid.map((c, idx) => (!c.claimed ? idx : -1)).filter((i) => i !== -1);
    }
    const adj = getAdjacentIndices(lastIndex).filter((i) => !grid[i].claimed);
    if (adj.length > 0) return adj;
    return grid.map((c, idx) => (!c.claimed ? idx : -1)).filter((i) => i !== -1);
  }, [grid, lastIndex]);

  const handleClaimCell = useCallback(
    (idx: number) => {
      if (!validMoves.includes(idx)) return;

      const cell = grid[idx];
      let delta = 1;
      let nextShields = shieldsLeft;
      let message = "Standard node claimed (+1 energy).";

      if (cell.kind === "relay") {
        delta = 3;
        soundFx.success(soundEnabled);
        message = "Bonus Node captured (+3 energy)!";
      } else if (cell.kind === "hazard") {
        if (shieldsLeft > 0) {
          delta = 1;
          nextShields = shieldsLeft - 1;
          soundFx.click(soundEnabled);
          message = "Shield absorbed hazard (+1 energy).";
        } else {
          delta = -2;
          soundFx.error(soundEnabled);
          message = "Hazard hit (-2 energy).";
        }
      } else {
        soundFx.click(soundEnabled);
      }

      const nextGrid = grid.map((c, i) => (i === idx ? { ...c, claimed: true } : c));
      const nextEnergy = Math.max(0, energy + delta);
      const nextTurns = turnsLeft - 1;

      setGrid(nextGrid);
      setShieldsLeft(nextShields);
      setEnergy(nextEnergy);
      setTurnsLeft(nextTurns);
      setLastIndex(idx);
      setHintIdx(null);

      if (nextEnergy >= TARGET_ENERGY) {
        soundFx.victory(soundEnabled);
        const stars = nextTurns >= 4 ? 3 : nextTurns >= 2 ? 2 : 1;
        onComplete({
          missionId: "nexus-paths",
          passed: true,
          stars,
          score: nextEnergy * 10 + nextTurns * 15,
          summaryNote: `Harvested ${nextEnergy} energy with ${nextTurns} turns remaining.`,
        });
        return;
      }

      if (nextTurns <= 0) {
        soundFx.error(soundEnabled);
        onComplete({
          missionId: "nexus-paths",
          passed: false,
          stars: 0,
          score: nextEnergy * 10,
          summaryNote: `Reached ${nextEnergy}/${TARGET_ENERGY} energy before turns ran out.`,
        });
        return;
      }

      setStatusMsg(message);
    },
    [energy, grid, onComplete, shieldsLeft, soundEnabled, turnsLeft, validMoves]
  );

  const handleRef = useRef(handleClaimCell);
  handleRef.current = handleClaimCell;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const cells: Board3DCell[] = grid.map((cell, idx) => {
      if (cell.claimed) return { index: idx, state: "claimed" };
      if (hintIdx === idx) return { index: idx, state: "hint" };
      if (cell.kind === "relay") return { index: idx, state: "relay" };
      if (cell.kind === "hazard") return { index: idx, state: "hazard" };
      if (validMoves.includes(idx)) return { index: idx, state: "valid" };
      return { index: idx, state: "idle" };
    });

    return {
      kind: "grid",
      gridSize: GRID_SIZE,
      cells,
    };
  }, [grid, hintIdx, validMoves]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0 || validMoves.length === 0) return;
    const relayMove = validMoves.find((idx) => grid[idx].kind === "relay");
    const safeMove = validMoves.find((idx) => grid[idx].kind !== "hazard");
    const best = relayMove ?? safeMove ?? validMoves[0];
    soundFx.hint(soundEnabled);
    setHintIdx(best);
    setHintsLeft((h) => h - 1);
    setStatusMsg("Hint highlighted the safest high-value tile.");
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1">
        <div className="text-xs text-cyan-400 font-medium">
          Grid Capture · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-lg font-bold text-white tabular-nums">
            {energy} / {TARGET_ENERGY} Energy
          </div>
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {turnsLeft} turns · {shieldsLeft} shields
          </span>
        </div>
      </div>

      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,760px)] flex flex-col items-center">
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
              <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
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
