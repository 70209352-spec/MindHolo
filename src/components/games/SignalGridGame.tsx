import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, Heart, RotateCcw, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface SignalGridGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

interface WaveSpec {
  size: number;
  count: number;
  label: string;
}

const WAVES: WaveSpec[] = [
  { size: 4, count: 5, label: "Round 1 · 4×4 Board" },
  { size: 4, count: 6, label: "Round 2 · 4×4 Board" },
  { size: 5, count: 8, label: "Round 3 · 5×5 Board" },
];

function generatePattern(size: number, count: number): number[] {
  const total = size * size;
  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, count);
}

export const SignalGridGame: React.FC<SignalGridGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [waveIdx, setWaveIdx] = useState(0);
  const [phase, setPhase] = useState<"memorize" | "recall">("memorize");
  const [targetCells, setTargetCells] = useState<number[]>(() =>
    generatePattern(WAVES[0].size, WAVES[0].count)
  );
  const [foundCells, setFoundCells] = useState<number[]>([]);
  const [wrongCells, setWrongCells] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(3 + upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [feedback, setFeedback] = useState("Watch the highlighted 3D tiles carefully.");

  const wave = WAVES[waveIdx];
  const previewMs = 2600 + upgrades.chrono * 700;

  useEffect(() => {
    if (phase !== "memorize") return;
    setFeedback(`Memorize (${(previewMs / 1000).toFixed(1)}s) — watch the highlighted tiles.`);
    const timer = window.setTimeout(() => {
      setPhase("recall");
      setFeedback("Click the matching tiles on the 3D board.");
    }, previewMs);
    return () => window.clearTimeout(timer);
  }, [phase, previewMs, waveIdx]);

  const startNextWave = useCallback(
    (nextIdx: number, currentScore: number, currentHearts: number) => {
      if (nextIdx >= WAVES.length) {
        soundFx.victory(soundEnabled);
        const stars = currentHearts >= 3 ? 3 : currentHearts === 2 ? 2 : 1;
        onComplete({
          missionId: "signal-grid",
          passed: true,
          stars,
          score: currentScore,
          summaryNote: `Cleared all 3 3D matrix waves with ${currentHearts} shields remaining.`,
        });
        return;
      }
      const nextSpec = WAVES[nextIdx];
      setWaveIdx(nextIdx);
      setTargetCells(generatePattern(nextSpec.size, nextSpec.count));
      setFoundCells([]);
      setWrongCells([]);
      setHintCell(null);
      setPhase("memorize");
    },
    [onComplete, soundEnabled]
  );

  const handleCellClick = useCallback(
    (index: number) => {
      if (phase !== "recall") return;
      if (foundCells.includes(index) || wrongCells.includes(index)) return;

      if (targetCells.includes(index)) {
        soundFx.success(soundEnabled);
        const nextFound = [...foundCells, index];
        const nextScore = score + 20;
        setFoundCells(nextFound);
        setScore(nextScore);
        if (hintCell === index) setHintCell(null);

        if (nextFound.length === targetCells.length) {
          setFeedback("Round cleared! Preparing next board...");
          window.setTimeout(() => {
            startNextWave(waveIdx + 1, nextScore, hearts);
          }, 650);
        } else {
          setFeedback(`Matched ${nextFound.length}/${targetCells.length} tiles.`);
        }
      } else {
        soundFx.error(soundEnabled);
        const nextWrong = [...wrongCells, index];
        const nextHearts = hearts - 1;
        setWrongCells(nextWrong);
        setHearts(nextHearts);

        if (nextHearts <= 0) {
          onComplete({
            missionId: "signal-grid",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Shields depleted on Wave ${waveIdx + 1}.`,
          });
        } else {
          setFeedback(`Mismatch — ${nextHearts} shields remaining.`);
        }
      }
    },
    [
      foundCells,
      hearts,
      hintCell,
      onComplete,
      phase,
      score,
      soundEnabled,
      startNextWave,
      targetCells,
      waveIdx,
      wrongCells,
    ]
  );

  const handleRef = useRef(handleCellClick);
  handleRef.current = handleCellClick;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  // Sync 3D Board state
  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const total = wave.size * wave.size;
    const cells: Board3DCell[] = Array.from({ length: total }, (_, idx) => {
      const isTarget = targetCells.includes(idx);
      const isFound = foundCells.includes(idx);
      const isWrong = wrongCells.includes(idx);
      const isHint = hintCell === idx;

      if (phase === "memorize" && isTarget) {
        return { index: idx, state: "lit" };
      }
      if (isFound) return { index: idx, state: "found" };
      if (isWrong) return { index: idx, state: "wrong" };
      if (isHint) return { index: idx, state: "hint" };
      return { index: idx, state: "idle" };
    });

    return {
      kind: "grid",
      gridSize: wave.size,
      cells,
    };
  }, [foundCells, hintCell, phase, targetCells, wave.size, wrongCells]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (phase !== "recall" || hintsLeft <= 0) return;
    const remaining = targetCells.filter((c) => !foundCells.includes(c));
    if (remaining.length === 0) return;
    soundFx.hint(soundEnabled);
    setHintCell(remaining[0]);
    setHintsLeft((h) => h - 1);
    setFeedback("Hint highlighted one target tile in amber.");
  };

  return (
    <>
      {/* Top-Left Compact Status Overlay */}
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1.5">
        <div className="text-xs text-cyan-400 font-medium">
          {wave.label} · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-lg font-bold text-white tabular-nums">
            {score} pts
          </div>
          <div className="flex items-center gap-1">
            {Array.from({ length: 3 + upgrades.shield }).map((_, i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${
                  i < hearts ? "text-rose-400 fill-rose-400" : "text-slate-700"
                }`}
              />
            ))}
            <span className="font-mono text-xs text-slate-300 ml-1 tabular-nums">
              {hearts}
            </span>
          </div>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,720px)] flex flex-col items-center">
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
              <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">{feedback}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={phase !== "recall" || hintsLeft <= 0}
                onClick={handleUseHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Hint ({hintsLeft})
              </button>
              <button
                type="button"
                onClick={onResetCamera}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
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
