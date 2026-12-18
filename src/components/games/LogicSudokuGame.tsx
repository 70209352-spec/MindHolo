import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Grid3X3, Heart, RotateCcw, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface LogicSudokuGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

const GRID_SIZE = 4;

const BASE_SOLUTION = [
  1, 2, 3, 4,
  3, 4, 1, 2,
  2, 1, 4, 3,
  4, 3, 2, 1,
];

interface SudokuTemplate {
  title: string;
  clueIndices: number[];
}

const SUDOKU_ROUNDS: SudokuTemplate[] = [
  {
    title: "Puzzle 1 · Warmup (7 Clues)",
    clueIndices: [0, 1, 6, 7, 8, 10, 13],
  },
  {
    title: "Puzzle 2 · Standard (6 Clues)",
    clueIndices: [0, 5, 8, 11, 13, 14],
  },
  {
    title: "Puzzle 3 · Master (5 Clues)",
    clueIndices: [0, 1, 6, 11, 13],
  },
];

function shuffleDigits(): number[] {
  const d = [1, 2, 3, 4];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

function buildSudokuPuzzle(template: SudokuTemplate): {
  solution: number[];
  fixedMask: boolean[];
  initialGrid: number[];
} {
  const perm = shuffleDigits();
  const swapTopRows = Math.random() < 0.5;
  const swapBotRows = Math.random() < 0.5;
  const swapLeftCols = Math.random() < 0.5;
  const swapRightCols = Math.random() < 0.5;
  const swapRowBands = Math.random() < 0.5;
  const swapColBands = Math.random() < 0.5;

  const rowOrder = [
    swapTopRows ? 1 : 0,
    swapTopRows ? 0 : 1,
    swapBotRows ? 3 : 2,
    swapBotRows ? 2 : 3,
  ];
  const finalRowOrder = swapRowBands
    ? [rowOrder[2], rowOrder[3], rowOrder[0], rowOrder[1]]
    : rowOrder;

  const colOrder = [
    swapLeftCols ? 1 : 0,
    swapLeftCols ? 0 : 1,
    swapRightCols ? 3 : 2,
    swapRightCols ? 2 : 3,
  ];
  const finalColOrder = swapColBands
    ? [colOrder[2], colOrder[3], colOrder[0], colOrder[1]]
    : colOrder;

  const solution = Array<number>(16).fill(0);
  const fixedMask = Array<boolean>(16).fill(false);
  const clueSet = new Set(template.clueIndices);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const srcRow = finalRowOrder[r];
      const srcCol = finalColOrder[c];
      const srcIdx = srcRow * 4 + srcCol;
      const dstIdx = r * 4 + c;
      solution[dstIdx] = perm[BASE_SOLUTION[srcIdx] - 1];
      if (clueSet.has(srcIdx)) {
        fixedMask[dstIdx] = true;
      }
    }
  }

  const initialGrid = solution.map((val, idx) => (fixedMask[idx] ? val : 0));
  return { solution, fixedMask, initialGrid };
}

function hasPlacementConflict(grid: number[], idx: number, digit: number): boolean {
  const row = Math.floor(idx / 4);
  const col = idx % 4;
  const boxRow = Math.floor(row / 2) * 2;
  const boxCol = Math.floor(col / 2) * 2;

  for (let i = 0; i < 4; i++) {
    const rIdx = row * 4 + i;
    if (rIdx !== idx && grid[rIdx] === digit) return true;
    const cIdx = i * 4 + col;
    if (cIdx !== idx && grid[cIdx] === digit) return true;
  }

  for (let dr = 0; dr < 2; dr++) {
    for (let dc = 0; dc < 2; dc++) {
      const bIdx = (boxRow + dr) * 4 + (boxCol + dc);
      if (bIdx !== idx && grid[bIdx] === digit) return true;
    }
  }

  return false;
}

function solveSudokuFromState(grid: number[]): number[] | null {
  const copy = [...grid];
  const emptyIdx = copy.indexOf(0);
  if (emptyIdx === -1) return copy;

  for (let d = 1; d <= 4; d++) {
    if (!hasPlacementConflict(copy, emptyIdx, d)) {
      copy[emptyIdx] = d;
      const solved = solveSudokuFromState(copy);
      if (solved) return solved;
      copy[emptyIdx] = 0;
    }
  }
  return null;
}

export const LogicSudokuGame: React.FC<LogicSudokuGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [puzzle, setPuzzle] = useState(() => buildSudokuPuzzle(SUDOKU_ROUNDS[0]));
  const [grid, setGrid] = useState<number[]>(() => [...puzzle.initialGrid]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(() => {
    const firstEmpty = puzzle.initialGrid.indexOf(0);
    return firstEmpty >= 0 ? firstEmpty : null;
  });
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(120 + upgrades.chrono * 20);
  const [hearts, setHearts] = useState(2 + upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [finished, setFinished] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    "Select an empty tile ('·'), then place 1–4 with no row, column, or 2×2 duplicate."
  );

  const template = SUDOKU_ROUNDS[roundIdx];
  const maxHearts = 2 + upgrades.shield;

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          soundFx.error(soundEnabled);
          onComplete({
            missionId: "logic-sudoku",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Timer ran out on ${template.title}.`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, onComplete, score, soundEnabled, template.title]);

  const handleTileClick = useCallback(
    (idx: number) => {
      if (finished) return;
      if (puzzle.fixedMask[idx]) {
        soundFx.click(soundEnabled);
        setStatusMsg("Given clues are locked. Click any editable or empty ('·') tile.");
        return;
      }
      soundFx.click(soundEnabled);
      setSelectedIdx(idx);
      const r = Math.floor(idx / 4) + 1;
      const c = (idx % 4) + 1;
      setStatusMsg(`Selected Row ${r}, Col ${c}. Choose digit 1–4 or Erase.`);
    },
    [finished, puzzle.fixedMask, soundEnabled]
  );

  const handleRef = useRef(handleTileClick);
  handleRef.current = handleTileClick;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const applyDigit = useCallback(
    (digit: number) => {
      if (finished || selectedIdx === null || puzzle.fixedMask[selectedIdx]) return;

      if (digit === 0) {
        if (grid[selectedIdx] === 0) return;
        const nextGrid = [...grid];
        nextGrid[selectedIdx] = 0;
        setGrid(nextGrid);
        soundFx.click(soundEnabled);
        setStatusMsg("Cleared tile.");
        return;
      }

      if (hasPlacementConflict(grid, selectedIdx, digit)) {
        soundFx.error(soundEnabled);
        setWrongIndex(selectedIdx);
        window.setTimeout(() => {
          setWrongIndex((curr) => (curr === selectedIdx ? null : curr));
        }, 350);

        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          setFinished(true);
          onComplete({
            missionId: "logic-sudoku",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Shields depleted due to duplicate digits on ${template.title}.`,
          });
          return;
        }
        setStatusMsg(`${digit} conflicts with the same row, column, or 2×2 box! ${nextHearts} shields left.`);
        return;
      }

      const nextGrid = [...grid];
      const wasEmpty = nextGrid[selectedIdx] === 0;
      nextGrid[selectedIdx] = digit;
      setGrid(nextGrid);
      soundFx.success(soundEnabled);

      const nextScore = wasEmpty ? score + 15 : score;
      setScore(nextScore);

      const nextEmpty = nextGrid.indexOf(0);
      if (nextEmpty === -1) {
        if (roundIdx + 1 >= SUDOKU_ROUNDS.length) {
          setFinished(true);
          soundFx.victory(soundEnabled);
          const stars = timeLeft >= 45 && hearts >= 2 ? 3 : timeLeft >= 18 ? 2 : 1;
          onComplete({
            missionId: "logic-sudoku",
            passed: true,
            stars,
            score: nextScore + timeLeft * 2,
            summaryNote: `Solved all ${SUDOKU_ROUNDS.length} 3D Sudoku grids with ${timeLeft}s remaining.`,
          });
          return;
        }

        const nextRoundIdx = roundIdx + 1;
        const nextPuzzle = buildSudokuPuzzle(SUDOKU_ROUNDS[nextRoundIdx]);
        setRoundIdx(nextRoundIdx);
        setPuzzle(nextPuzzle);
        setGrid([...nextPuzzle.initialGrid]);
        setSelectedIdx(nextPuzzle.initialGrid.indexOf(0));
        setWrongIndex(null);
        setStatusMsg(`${SUDOKU_ROUNDS[nextRoundIdx].title} — continue solving!`);
      } else {
        setSelectedIdx(nextEmpty);
        const filledCount = nextGrid.filter((v) => v > 0).length;
        setStatusMsg(`Placed ${digit} (${filledCount}/16 filled).`);
      }
    },
    [
      finished,
      grid,
      hearts,
      onComplete,
      puzzle.fixedMask,
      roundIdx,
      score,
      selectedIdx,
      soundEnabled,
      template.title,
      timeLeft,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      if (e.key >= "1" && e.key <= "4") {
        applyDigit(Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        applyDigit(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyDigit, finished]);

  const handleUseHint = () => {
    if (hintsLeft <= 0 || finished) return;
    const solvedBoard = solveSudokuFromState(grid) ?? puzzle.solution;
    const targetIdx =
      selectedIdx !== null && !puzzle.fixedMask[selectedIdx] && grid[selectedIdx] === 0
        ? selectedIdx
        : grid.indexOf(0);
    if (targetIdx === -1) return;

    const correctDigit = solvedBoard[targetIdx];
    soundFx.hint(soundEnabled);
    setHintsLeft((h) => h - 1);
    setSelectedIdx(targetIdx);

    const nextGrid = [...grid];
    nextGrid[targetIdx] = correctDigit;
    setGrid(nextGrid);

    const nextEmpty = nextGrid.indexOf(0);
    if (nextEmpty === -1) {
      if (roundIdx + 1 >= SUDOKU_ROUNDS.length) {
        setFinished(true);
        soundFx.victory(soundEnabled);
        const stars = timeLeft >= 45 && hearts >= 2 ? 3 : timeLeft >= 18 ? 2 : 1;
        onComplete({
          missionId: "logic-sudoku",
          passed: true,
          stars,
          score: score + timeLeft * 2,
          summaryNote: `Solved all ${SUDOKU_ROUNDS.length} 3D Sudoku grids with ${timeLeft}s remaining.`,
        });
        return;
      }
      const nextRoundIdx = roundIdx + 1;
      const nextPuzzle = buildSudokuPuzzle(SUDOKU_ROUNDS[nextRoundIdx]);
      setRoundIdx(nextRoundIdx);
      setPuzzle(nextPuzzle);
      setGrid([...nextPuzzle.initialGrid]);
      setSelectedIdx(nextPuzzle.initialGrid.indexOf(0));
      setStatusMsg(`Hint finished puzzle! Starting ${SUDOKU_ROUNDS[nextRoundIdx].title}.`);
    } else {
      setSelectedIdx(nextEmpty);
      setStatusMsg(`Hint filled ${correctDigit} into Row ${Math.floor(targetIdx / 4) + 1}, Col ${(targetIdx % 4) + 1}.`);
    }
  };

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const cells: Board3DCell[] = grid.map((val, idx) => {
      if (wrongIndex === idx) {
        return { index: idx, state: "wrong", label: val > 0 ? String(val) : "!" };
      }
      if (selectedIdx === idx) {
        return { index: idx, state: "lit", label: val > 0 ? String(val) : "?" };
      }
      if (puzzle.fixedMask[idx]) {
        return { index: idx, state: "valid", label: String(val) };
      }
      if (val > 0) {
        return { index: idx, state: "found", label: String(val) };
      }
      return { index: idx, state: "idle", label: "·" };
    });

    return {
      kind: "grid",
      gridSize: GRID_SIZE,
      cells,
    };
  }, [grid, puzzle.fixedMask, selectedIdx, wrongIndex]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const filledCount = grid.filter((v) => v > 0).length;

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1.5">
        <div className="text-xs text-cyan-400 font-medium">
          Round {roundIdx + 1}/{SUDOKU_ROUNDS.length} · {template.title} · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div
            className={`font-mono text-lg font-bold tabular-nums ${
              timeLeft <= 20 ? "text-rose-400" : "text-white"
            }`}
          >
            {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
          </div>
          <div className="font-mono text-sm text-emerald-400 tabular-nums">
            {filledCount}/16 Filled
          </div>
          <div className="flex items-center gap-1">
            {Array.from({ length: maxHearts }).map((_, i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${
                  i < hearts ? "text-rose-400 fill-rose-400" : "text-slate-700"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,820px)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="px-3.5 py-1 text-[11px] font-medium rounded-t-lg border border-b-0 border-slate-800 bg-[#111827]/94 text-slate-300 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? "▴ Show Controls" : "▾ Hide Controls"}
        </button>

        {!dockCollapsed && (
          <div className="w-full rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-200 min-w-0">
                <Grid3X3 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="truncate">{statusMsg}</span>
              </div>
              <div className="text-[11px] text-slate-400 hidden sm:block shrink-0">
                Keys 1–4 supported
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={selectedIdx === null}
                    onClick={() => applyDigit(num)}
                    className="w-11 h-10 font-mono text-base font-bold rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={selectedIdx === null || grid[selectedIdx] === 0}
                  onClick={() => applyDigit(0)}
                  className="inline-flex items-center gap-1.5 px-3 h-10 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Erase
                </button>
              </div>

              <div className="flex items-center gap-2">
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
          </div>
        )}
      </div>
    </>
  );
};
