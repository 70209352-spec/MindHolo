import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlipHorizontal2, Heart, RotateCcw, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface MirrorCircuitGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

type MirrorMode = "horizontal" | "point180";

interface MirrorRoundConfig {
  size: number;
  count: number;
  mode: MirrorMode;
  title: string;
  ruleText: string;
}

interface MirrorRoundState {
  sources: number[];
  targets: number[];
}

const ROUNDS: MirrorRoundConfig[] = [
  {
    size: 4,
    count: 4,
    mode: "horizontal",
    title: "4×4 Horizontal Mirror",
    ruleText: "Horizontal Mirror: match Left ↔ Right across the center line.",
  },
  {
    size: 6,
    count: 7,
    mode: "horizontal",
    title: "6×6 Horizontal Mirror",
    ruleText: "Horizontal Mirror: match Left ↔ Right on the 6×6 grid.",
  },
  {
    size: 4,
    count: 5,
    mode: "point180",
    title: "4×4 180° Point Mirror",
    ruleText: "180° Point Mirror: flip BOTH Left ↔ Right AND Top ↔ Bottom.",
  },
];

function buildMirrorRound(config: MirrorRoundConfig): MirrorRoundState {
  const halfCols = config.size / 2;
  const leftPool: number[] = [];
  for (let r = 0; r < config.size; r++) {
    for (let c = 0; c < halfCols; c++) {
      leftPool.push(r * config.size + c);
    }
  }

  for (let i = leftPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [leftPool[i], leftPool[j]] = [leftPool[j], leftPool[i]];
  }

  const sources = leftPool.slice(0, config.count);
  const targets = sources.map((idx) => {
    const r = Math.floor(idx / config.size);
    const c = idx % config.size;
    const mirrorCol = config.size - 1 - c;
    const mirrorRow =
      config.mode === "point180" ? config.size - 1 - r : r;
    return mirrorRow * config.size + mirrorCol;
  });

  return { sources, targets };
}

export const MirrorCircuitGame: React.FC<MirrorCircuitGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [roundData, setRoundData] = useState<MirrorRoundState>(() =>
    buildMirrorRound(ROUNDS[0])
  );
  const [foundTargets, setFoundTargets] = useState<number[]>([]);
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(75 + upgrades.chrono * 15);
  const [hearts, setHearts] = useState(2 + upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [finished, setFinished] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(ROUNDS[0].ruleText);

  const config = ROUNDS[roundIdx];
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
            missionId: "mirror-circuit",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Clock expired on Round ${roundIdx + 1}/${ROUNDS.length} (${config.title}).`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.title, finished, onComplete, roundIdx, score, soundEnabled]);

  const handleTileClick = useCallback(
    (idx: number) => {
      if (finished) return;

      const col = idx % config.size;
      const halfCols = config.size / 2;
      if (col < halfCols) {
        soundFx.click(soundEnabled);
        setStatusMsg("Left half is the reference pattern — click its mirror on the RIGHT half.");
        return;
      }

      if (foundTargets.includes(idx)) return;

      if (roundData.targets.includes(idx)) {
        soundFx.success(soundEnabled);
        setHintIdx(null);
        const nextFound = [...foundTargets, idx];
        const nextScore = score + 25;
        setFoundTargets(nextFound);
        setScore(nextScore);

        if (nextFound.length >= roundData.targets.length) {
          if (roundIdx + 1 >= ROUNDS.length) {
            setFinished(true);
            soundFx.victory(soundEnabled);
            const stars = timeLeft >= 30 && hearts >= 2 ? 3 : timeLeft >= 12 ? 2 : 1;
            onComplete({
              missionId: "mirror-circuit",
              passed: true,
              stars,
              score: nextScore + timeLeft * 2,
              summaryNote: `Mirrored all ${ROUNDS.length} symmetry rounds with ${timeLeft}s left.`,
            });
            return;
          }

          const nextRound = roundIdx + 1;
          setRoundIdx(nextRound);
          setRoundData(buildMirrorRound(ROUNDS[nextRound]));
          setFoundTargets([]);
          setWrongIndex(null);
          setStatusMsg(ROUNDS[nextRound].ruleText);
        } else {
          setStatusMsg(
            `Matched ${nextFound.length}/${roundData.targets.length} — ${config.ruleText}`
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
            missionId: "mirror-circuit",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Shields depleted on Round ${roundIdx + 1} (${config.title}).`,
          });
          return;
        }
        setStatusMsg(`Not a mirror match! ${nextHearts} shields left.`);
      }
    },
    [
      config.ruleText,
      config.size,
      config.title,
      finished,
      foundTargets,
      hearts,
      onComplete,
      roundData.targets,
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
    const total = config.size * config.size;
    const halfCols = config.size / 2;
    const cells: Board3DCell[] = Array.from({ length: total }, (_, idx) => {
      const col = idx % config.size;
      if (roundData.sources.includes(idx)) {
        return { index: idx, state: "lit", label: "S" };
      }
      if (foundTargets.includes(idx)) {
        return { index: idx, state: "found", label: "M" };
      }
      if (wrongIndex === idx) {
        return { index: idx, state: "wrong" };
      }
      if (hintIdx === idx) {
        return { index: idx, state: "hint", label: "?" };
      }
      return {
        index: idx,
        state: "idle",
        label: col < halfCols ? undefined : "·",
      };
    });

    return {
      kind: "grid",
      gridSize: config.size,
      cells,
    };
  }, [config.size, foundTargets, hintIdx, roundData.sources, wrongIndex]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0) return;
    const remaining = roundData.targets.find((t) => !foundTargets.includes(t));
    if (remaining === undefined) return;
    soundFx.hint(soundEnabled);
    setHintIdx(remaining);
    setHintsLeft((h) => h - 1);
    setStatusMsg("Hint marked one mirrored target tile in amber on the right side.");
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1.5">
        <div className="text-xs text-cyan-400 font-medium">
          Round {roundIdx + 1}/{ROUNDS.length} · {config.title} · {playerName}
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
            {foundTargets.length}/{roundData.targets.length} Mirrored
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
              <FlipHorizontal2 className="w-4 h-4 text-cyan-400 shrink-0" />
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
