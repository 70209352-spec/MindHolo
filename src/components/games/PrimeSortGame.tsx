import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Filter, Heart, RotateCcw, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface PrimeSortGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

interface RuleRound {
  title: string;
  prompt: string;
  pool: number[];
  predicate: (n: number) => boolean;
}

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) return false;
  }
  return true;
}

function shuffleNumbers(arr: number[]): number[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const ROUNDS: RuleRound[] = [
  {
    title: "Odd Numbers",
    prompt: "Click all ODD numbers from lowest to highest.",
    pool: Array.from({ length: 16 }, (_, i) => i + 1),
    predicate: (n) => n % 2 === 1,
  },
  {
    title: "Multiples of 3",
    prompt: "Click all MULTIPLES OF 3 from lowest to highest.",
    pool: Array.from({ length: 16 }, (_, i) => i + 3),
    predicate: (n) => n % 3 === 0,
  },
  {
    title: "Prime Numbers",
    prompt: "Click all PRIME numbers from lowest to highest.",
    pool: [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 17, 18, 19],
    predicate: isPrime,
  },
];

const GRID_SIZE = 4;

export const PrimeSortGame: React.FC<PrimeSortGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [boardNums, setBoardNums] = useState<number[]>(() => shuffleNumbers(ROUNDS[0].pool));
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(75 + upgrades.chrono * 15);
  const [hearts, setHearts] = useState(2 + upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(ROUNDS[0].prompt);

  const round = ROUNDS[roundIdx];
  const maxHearts = 2 + upgrades.shield;

  const expectedValues = useMemo(
    () => boardNums.filter(round.predicate).sort((a, b) => a - b),
    [boardNums, round]
  );

  const nextTargetValue = expectedValues[pickedIndices.length];

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          soundFx.error(soundEnabled);
          onComplete({
            missionId: "prime-sort",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Timer ran out on Round ${roundIdx + 1}/${ROUNDS.length}.`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, onComplete, roundIdx, score, soundEnabled]);

  const handleTileClick = useCallback(
    (idx: number) => {
      if (finished) return;
      if (pickedIndices.includes(idx)) return;

      const value = boardNums[idx];
      if (value === nextTargetValue) {
        soundFx.success(soundEnabled);
        setHintIdx(null);
        const nextPicked = [...pickedIndices, idx];
        const nextScore = score + 20;
        setPickedIndices(nextPicked);
        setScore(nextScore);

        if (nextPicked.length >= expectedValues.length) {
          if (roundIdx + 1 >= ROUNDS.length) {
            setFinished(true);
            soundFx.victory(soundEnabled);
            const stars = timeLeft >= 35 && hearts >= 2 ? 3 : timeLeft >= 15 ? 2 : 1;
            onComplete({
              missionId: "prime-sort",
              passed: true,
              stars,
              score: nextScore + timeLeft * 2,
              summaryNote: `Completed all ${ROUNDS.length} number rules with ${timeLeft}s remaining.`,
            });
            return;
          }

          const nextRound = roundIdx + 1;
          setRoundIdx(nextRound);
          setBoardNums(shuffleNumbers(ROUNDS[nextRound].pool));
          setPickedIndices([]);
          setWrongIndex(null);
          setStatusMsg(ROUNDS[nextRound].prompt);
        } else {
          setStatusMsg(
            `Found ${value} (${nextPicked.length}/${expectedValues.length}) — ${round.prompt}`
          );
        }
      } else {
        soundFx.error(soundEnabled);
        setWrongIndex(idx);
        window.setTimeout(() => {
          setWrongIndex((curr) => (curr === idx ? null : curr));
        }, 350);

        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          setFinished(true);
          onComplete({
            missionId: "prime-sort",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Shields depleted on Round ${roundIdx + 1} (${round.title}).`,
          });
          return;
        }
        setStatusMsg(`Expected lowest matching number — ${nextHearts} shields remaining.`);
      }
    },
    [
      boardNums,
      expectedValues.length,
      finished,
      hearts,
      nextTargetValue,
      onComplete,
      pickedIndices,
      round.prompt,
      round.title,
      roundIdx,
      score,
      soundEnabled,
      timeLeft,
    ]
  );

  const handleRef = useRef(handleTileClick);
  handleRef.current = handleTileClick;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const cells: Board3DCell[] = boardNums.map((num, idx) => {
      if (pickedIndices.includes(idx)) {
        return { index: idx, state: "found", label: String(num) };
      }
      if (wrongIndex === idx) {
        return { index: idx, state: "wrong", label: String(num) };
      }
      if (hintIdx === idx) {
        return { index: idx, state: "hint", label: String(num) };
      }
      return { index: idx, state: "idle", label: String(num) };
    });

    return {
      kind: "grid",
      gridSize: GRID_SIZE,
      cells,
    };
  }, [boardNums, hintIdx, pickedIndices, wrongIndex]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0 || nextTargetValue === undefined) return;
    const targetIdx = boardNums.indexOf(nextTargetValue);
    if (targetIdx === -1) return;
    soundFx.hint(soundEnabled);
    setHintIdx(targetIdx);
    setHintsLeft((h) => h - 1);
    setStatusMsg(`Hint highlighted ${nextTargetValue} on the 3D board.`);
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1.5">
        <div className="text-xs text-cyan-400 font-medium">
          Round {roundIdx + 1}/{ROUNDS.length} · {round.title} · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div
            className={`font-mono text-lg font-bold tabular-nums ${
              timeLeft <= 15 ? "text-rose-400" : "text-white"
            }`}
          >
            {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
          </div>
          <div className="font-mono text-sm text-emerald-400 tabular-nums">
            {pickedIndices.length}/{expectedValues.length}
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
              <Filter className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">{statusMsg}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
