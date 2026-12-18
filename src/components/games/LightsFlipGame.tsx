import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Grid3X3, RotateCcw, Shield, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface LightsFlipGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

const GRID_SIZE = 4;
const STAGE_SCRAMBLES = [3, 4, 5];

function applyCrossToggle(board: boolean[], index: number): boolean[] {
  const next = [...board];
  const r = Math.floor(index / GRID_SIZE);
  const c = index % GRID_SIZE;
  const targets = [
    [r, c],
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ];
  for (const [nr, nc] of targets) {
    if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
      const idx = nr * GRID_SIZE + nc;
      next[idx] = !next[idx];
    }
  }
  return next;
}

function createSolvablePuzzle(steps: number): {
  board: boolean[];
  solutionSet: Set<number>;
} {
  let board = Array.from({ length: GRID_SIZE * GRID_SIZE }, () => true);
  const indices = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const picks = indices.slice(0, steps);
  const solutionSet = new Set<number>(picks);
  for (const idx of picks) {
    board = applyCrossToggle(board, idx);
  }
  return { board, solutionSet };
}

export const LightsFlipGame: React.FC<LightsFlipGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [stageIdx, setStageIdx] = useState(0);
  const initialPuzzle = useMemo(() => createSolvablePuzzle(STAGE_SCRAMBLES[0]), []);
  const [board, setBoard] = useState<boolean[]>(initialPuzzle.board);
  const [solutionSet, setSolutionSet] = useState<Set<number>>(initialPuzzle.solutionSet);
  const [history, setHistory] = useState<number[]>([]);
  const [movesLeft, setMovesLeft] = useState(
    STAGE_SCRAMBLES.reduce((a, b) => a + b + 3, 0) + upgrades.chrono * 2
  );
  const [undosLeft, setUndosLeft] = useState(upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    "Click any 3D tile to flip it and its adjacent neighbors until all 16 glow green."
  );

  const alignedCount = useMemo(() => board.filter(Boolean).length, [board]);

  const handleTileClick = useCallback(
    (idx: number) => {
      if (movesLeft <= 0) return;

      const nextBoard = applyCrossToggle(board, idx);
      const nextSolution = new Set(solutionSet);
      if (nextSolution.has(idx)) {
        nextSolution.delete(idx);
      } else {
        nextSolution.add(idx);
      }

      const nextMoves = movesLeft - 1;
      setBoard(nextBoard);
      setSolutionSet(nextSolution);
      setHistory((prev) => [...prev, idx]);
      setMovesLeft(nextMoves);
      setHintIdx(null);

      const solved = nextBoard.every(Boolean);
      if (solved) {
        soundFx.success(soundEnabled);
        const stageScore = score + 50;
        setScore(stageScore);

        if (stageIdx + 1 >= STAGE_SCRAMBLES.length) {
          soundFx.victory(soundEnabled);
          const stars = nextMoves >= 6 ? 3 : nextMoves >= 2 ? 2 : 1;
          onComplete({
            missionId: "lights-flip",
            passed: true,
            stars,
            score: stageScore + nextMoves * 15,
            summaryNote: `Aligned all ${STAGE_SCRAMBLES.length} 3D boards with ${nextMoves} moves remaining.`,
          });
          return;
        }

        const nextStage = stageIdx + 1;
        const fresh = createSolvablePuzzle(STAGE_SCRAMBLES[nextStage]);
        setStageIdx(nextStage);
        setBoard(fresh.board);
        setSolutionSet(fresh.solutionSet);
        setHistory([]);
        setStatusMsg(`Stage ${nextStage} aligned! Moving to Stage ${nextStage + 1}...`);
        return;
      }

      if (nextMoves <= 0) {
        soundFx.error(soundEnabled);
        onComplete({
          missionId: "lights-flip",
          passed: false,
          stars: 0,
          score,
          summaryNote: `Out of moves on Stage ${stageIdx + 1}/${STAGE_SCRAMBLES.length}.`,
        });
        return;
      }

      soundFx.click(soundEnabled);
      const nowLit = nextBoard.filter(Boolean).length;
      setStatusMsg(`${nowLit}/16 tiles aligned · ${nextMoves} moves remaining.`);
    },
    [board, movesLeft, onComplete, score, solutionSet, soundEnabled, stageIdx]
  );

  const handleRef = useRef(handleTileClick);
  handleRef.current = handleTileClick;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const cells: Board3DCell[] = board.map((isLit, idx) => {
      if (hintIdx === idx) return { index: idx, state: "hint" };
      return { index: idx, state: isLit ? "found" : "idle" };
    });

    return {
      kind: "grid",
      gridSize: GRID_SIZE,
      cells,
    };
  }, [board, hintIdx]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0 || solutionSet.size === 0) return;
    const firstSolution = Array.from(solutionSet)[0];
    soundFx.hint(soundEnabled);
    setHintIdx(firstSolution);
    setHintsLeft((h) => h - 1);
    setStatusMsg("Hint highlighted an optimal tile to click in amber.");
  };

  const handleUndo = () => {
    if (undosLeft <= 0 || history.length === 0) return;
    const lastIdx = history[history.length - 1];
    const nextBoard = applyCrossToggle(board, lastIdx);
    const nextSolution = new Set(solutionSet);
    if (nextSolution.has(lastIdx)) {
      nextSolution.delete(lastIdx);
    } else {
      nextSolution.add(lastIdx);
    }
    soundFx.click(soundEnabled);
    setBoard(nextBoard);
    setSolutionSet(nextSolution);
    setHistory((prev) => prev.slice(0, -1));
    setUndosLeft((u) => u - 1);
    setMovesLeft((m) => m + 1);
    setHintIdx(null);
    setStatusMsg("Shield undid your last move and refunded 1 move.");
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1">
        <div className="text-xs text-cyan-400 font-medium">
          Stage {stageIdx + 1}/{STAGE_SCRAMBLES.length} · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
            {alignedCount}/16 Lit
          </div>
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {movesLeft} moves left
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
              <Grid3X3 className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">{statusMsg}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={undosLeft <= 0 || history.length === 0}
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                Undo ({undosLeft})
              </button>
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
