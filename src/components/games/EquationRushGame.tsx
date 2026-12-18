import React, { useEffect, useState } from "react";
import { RotateCcw, Shield, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface EquationRushGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
}

interface MathPuzzle {
  nums: number[];
  target: number;
  hint: string;
}

const PUZZLE_POOL: MathPuzzle[] = [
  { nums: [4, 6, 3, 2], target: 22, hint: "Multiply 6 × 4 = 24, then subtract 2." },
  { nums: [5, 7, 2, 3], target: 32, hint: "Multiply 5 × 7 = 35, then subtract 3." },
  { nums: [8, 3, 4, 2], target: 28, hint: "Multiply 8 × 3 = 24, then add 4." },
  { nums: [9, 4, 6, 2], target: 42, hint: "Multiply 9 × 4 = 36, then add 6." },
  { nums: [7, 6, 5, 3], target: 39, hint: "Multiply 7 × 6 = 42, then subtract 3." },
  { nums: [6, 5, 4, 3], target: 27, hint: "Multiply 6 × 5 = 30, then subtract 3." },
  { nums: [9, 5, 3, 2], target: 40, hint: "Compute 9 × 5 = 45 and 3 + 2 = 5, then 45 - 5." },
  { nums: [8, 6, 4, 3], target: 44, hint: "Multiply 8 × 6 = 48, then subtract 4." },
  { nums: [7, 4, 5, 2], target: 26, hint: "Multiply 7 × 4 = 28, then subtract 2." },
  { nums: [8, 5, 3, 2], target: 34, hint: "Compute 8 × 5 = 40 and 3 × 2 = 6, then 40 - 6." },
  { nums: [9, 3, 7, 4], target: 31, hint: "Multiply 9 × 3 = 27, then add 4." },
  { nums: [6, 8, 5, 2], target: 43, hint: "Multiply 6 × 8 = 48, then subtract 5." },
];

function pickPuzzleDeck(): MathPuzzle[] {
  const copy = [...PUZZLE_POOL];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type Op = "+" | "-" | "×";

interface TileItem {
  id: number;
  value: number;
}

const TARGET_ROUNDS = 4;

export const EquationRushGame: React.FC<EquationRushGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  onComplete,
}) => {
  const [deck] = useState<MathPuzzle[]>(() => pickPuzzleDeck());
  const [deckCursor, setDeckCursor] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90 + upgrades.chrono * 15);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [shieldsLeft, setShieldsLeft] = useState(upgrades.shield);
  const [shownHint, setShownHint] = useState<string | null>(null);

  const currentPuzzle = deck[deckCursor % deck.length];
  const [tiles, setTiles] = useState<TileItem[]>(() =>
    currentPuzzle.nums.map((value, id) => ({ id, value }))
  );
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [selectedOp, setSelectedOp] = useState<Op | null>(null);
  const [nextId, setNextId] = useState(10);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    onBoardChange({
      kind: "alchemy",
      gridSize: 4,
      cells: [],
      alchemyPulse: solvedCount,
    });
  }, [onBoardChange, solvedCount]);

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          soundFx.error(soundEnabled);
          onComplete({
            missionId: "equation-rush",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Timer ended after ${solvedCount}/${TARGET_ROUNDS} equations.`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, onComplete, score, solvedCount, soundEnabled]);

  const loadPuzzleAt = (cursor: number) => {
    const p = deck[cursor % deck.length];
    setDeckCursor(cursor);
    setTiles(p.nums.map((value, idx) => ({ id: idx + cursor * 10, value })));
    setSelectedTileId(null);
    setSelectedOp(null);
    setShownHint(null);
  };

  const handleResetTiles = () => {
    soundFx.click(soundEnabled);
    setTiles(currentPuzzle.nums.map((value, idx) => ({ id: idx + nextId, value })));
    setNextId((n) => n + 10);
    setSelectedTileId(null);
    setSelectedOp(null);
  };

  const handleTileClick = (tile: TileItem) => {
    if (finished) return;

    if (selectedTileId === null) {
      soundFx.click(soundEnabled);
      setSelectedTileId(tile.id);
      return;
    }

    if (selectedTileId === tile.id) {
      setSelectedTileId(null);
      setSelectedOp(null);
      return;
    }

    if (!selectedOp) {
      soundFx.click(soundEnabled);
      setSelectedTileId(tile.id);
      return;
    }

    const firstTile = tiles.find((t) => t.id === selectedTileId);
    if (!firstTile) return;

    const a = firstTile.value;
    const b = tile.value;
    const result = selectedOp === "+" ? a + b : selectedOp === "-" ? a - b : a * b;

    const remaining = tiles.filter(
      (t) => t.id !== firstTile.id && t.id !== tile.id
    );
    const merged: TileItem = { id: nextId, value: result };
    const updatedTiles = [...remaining, merged];

    setTiles(updatedTiles);
    setNextId((n) => n + 1);
    setSelectedTileId(null);
    setSelectedOp(null);

    if (result === currentPuzzle.target) {
      soundFx.success(soundEnabled);
      const nextSolved = solvedCount + 1;
      const nextScore = score + 40;
      setScore(nextScore);
      setSolvedCount(nextSolved);

      if (nextSolved >= TARGET_ROUNDS) {
        setFinished(true);
        soundFx.victory(soundEnabled);
        const stars = timeLeft >= 45 ? 3 : timeLeft >= 20 ? 2 : 1;
        onComplete({
          missionId: "equation-rush",
          passed: true,
          stars,
          score: nextScore + timeLeft,
          summaryNote: `Solved all ${TARGET_ROUNDS} targets with ${timeLeft}s left.`,
        });
        return;
      }

      loadPuzzleAt(deckCursor + 1);
    } else {
      soundFx.click(soundEnabled);
    }
  };

  const handleUseHint = () => {
    if (hintsLeft <= 0 || shownHint) return;
    soundFx.hint(soundEnabled);
    setShownHint(currentPuzzle.hint);
    setHintsLeft((h) => h - 1);
  };

  const handleSkipWithShield = () => {
    if (shieldsLeft <= 0 || finished) return;
    soundFx.click(soundEnabled);
    setShieldsLeft((s) => s - 1);
    loadPuzzleAt(deckCursor + 1);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-20 pb-5 px-4 sm:px-6 max-w-[920px] mx-auto">
      {/* Top Status Strip */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3">
        <div>
          <div className="text-xs text-cyan-400 font-medium">
            {playerName} · Targets {solvedCount}/{TARGET_ROUNDS}
          </div>
          <div className="text-sm text-slate-200 mt-0.5">
            {shownHint
              ? `Hint: ${shownHint}`
              : "Pick a tile, pick +, -, or ×, then merge with a second tile."}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`font-mono text-xl font-bold tabular-nums ${
              timeLeft <= 15 ? "text-rose-400" : "text-white"
            }`}
          >
            {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
          </div>
          <button
            type="button"
            disabled={shieldsLeft <= 0}
            onClick={handleSkipWithShield}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            Swap ({shieldsLeft})
          </button>
          <button
            type="button"
            disabled={hintsLeft <= 0 || Boolean(shownHint)}
            onClick={handleUseHint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Hint ({hintsLeft})
          </button>
        </div>
      </div>

      {/* Bottom Target Console */}
      <div className="pointer-events-auto max-w-lg w-full mx-auto rounded-2xl border border-slate-800 bg-[#111827]/94 p-5 space-y-5 text-center">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-xs text-slate-400">Target Number</span>
          <span className="font-mono text-3xl font-bold text-amber-400 tabular-nums">
            {currentPuzzle.target}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {tiles.map((tile) => {
            const isSelected = selectedTileId === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => handleTileClick(tile)}
                className={`min-w-[68px] h-14 px-4 rounded-xl border-2 font-mono text-2xl font-bold tabular-nums transition-all cursor-pointer ${
                  isSelected
                    ? "border-cyan-400 bg-cyan-500/20 text-white scale-105"
                    : "border-slate-700 bg-slate-900 hover:border-cyan-500/60 text-white"
                }`}
              >
                {tile.value}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-2.5">
          {(["+", "-", "×"] as const).map((op) => {
            const active = selectedOp === op;
            return (
              <button
                key={op}
                type="button"
                disabled={selectedTileId === null}
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setSelectedOp(op);
                }}
                className={`w-13 h-11 rounded-xl border-2 font-mono text-lg font-bold transition-colors cursor-pointer disabled:opacity-35 ${
                  active
                    ? "border-amber-400 bg-amber-500/20 text-amber-200"
                    : "border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-100"
                }`}
              >
                {op}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleResetTiles}
            className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
};
