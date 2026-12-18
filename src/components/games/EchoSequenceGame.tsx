import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, ListOrdered, RotateCcw, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DCell, Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface EchoSequenceGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerTileClick: (handler: ((index: number) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

const GRID_SIZE = 3;
const ROUND_LENGTHS = [4, 5, 6, 7];

function buildSequence(length: number): number[] {
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let pick = Math.floor(Math.random() * (GRID_SIZE * GRID_SIZE));
    if (i > 0 && pick === seq[i - 1]) {
      pick = (pick + 1 + Math.floor(Math.random() * 7)) % (GRID_SIZE * GRID_SIZE);
    }
    seq.push(pick);
  }
  return seq;
}

export const EchoSequenceGame: React.FC<EchoSequenceGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerTileClick,
  onComplete,
  onResetCamera,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [sequence, setSequence] = useState<number[]>(() => buildSequence(ROUND_LENGTHS[0]));
  const [phase, setPhase] = useState<"playback" | "recall">("playback");
  const [activeLitIdx, setActiveLitIdx] = useState<number | null>(null);
  const [flashTile, setFlashTile] = useState<{ index: number; state: "found" | "wrong" } | null>(
    null
  );
  const [stepCursor, setStepCursor] = useState(0);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(2 + upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Watch and listen to the 3D sequence.");

  const stepIntervalMs = 580 + upgrades.chrono * 110;
  const maxHearts = 2 + upgrades.shield;

  // Animated playback of sequence
  useEffect(() => {
    if (phase !== "playback") return;
    let cancelled = false;
    const timers: number[] = [];

    setActiveLitIdx(null);
    setStatusMsg(`Round ${roundIdx + 1}/${ROUND_LENGTHS.length} — watch the sequence...`);

    const leadTimer = window.setTimeout(() => {
      sequence.forEach((tileIdx, step) => {
        const onAt = step * stepIntervalMs;
        const offAt = onAt + Math.round(stepIntervalMs * 0.68);

        timers.push(
          window.setTimeout(() => {
            if (cancelled) return;
            setActiveLitIdx(tileIdx);
            soundFx.note(soundEnabled, tileIdx);
          }, onAt)
        );

        timers.push(
          window.setTimeout(() => {
            if (cancelled) return;
            setActiveLitIdx(null);
          }, offAt)
        );
      });

      const doneAt = sequence.length * stepIntervalMs + 140;
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          setActiveLitIdx(null);
          setPhase("recall");
          setStatusMsg(`Repeat all ${sequence.length} tiles in exact order.`);
        }, doneAt)
      );
    }, 450);

    timers.push(leadTimer);

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [phase, roundIdx, sequence, soundEnabled, stepIntervalMs]);

  const handleTileClick = useCallback(
    (idx: number) => {
      if (phase !== "recall") return;
      const expected = sequence[stepCursor];

      if (idx === expected) {
        soundFx.note(soundEnabled, idx);
        setHintCell(null);
        setFlashTile({ index: idx, state: "found" });
        window.setTimeout(() => {
          setFlashTile((curr) => (curr?.index === idx ? null : curr));
        }, 240);

        const nextStep = stepCursor + 1;
        const nextScore = score + 15;
        setScore(nextScore);

        if (nextStep >= sequence.length) {
          if (roundIdx + 1 >= ROUND_LENGTHS.length) {
            soundFx.victory(soundEnabled);
            const stars = hearts >= 2 ? 3 : hearts === 1 ? 2 : 1;
            onComplete({
              missionId: "echo-sequence",
              passed: true,
              stars,
              score: nextScore + hearts * 25,
              summaryNote: `Repeated all ${ROUND_LENGTHS.length} sequences with ${hearts} shields left.`,
            });
            return;
          }

          const nextRound = roundIdx + 1;
          setStatusMsg("Sequence matched! Preparing next round...");
          setPhase("playback");
          setRoundIdx(nextRound);
          setStepCursor(0);
          setSequence(buildSequence(ROUND_LENGTHS[nextRound]));
        } else {
          setStepCursor(nextStep);
          setStatusMsg(`Matched step ${nextStep}/${sequence.length}.`);
        }
      } else {
        soundFx.error(soundEnabled);
        setFlashTile({ index: idx, state: "wrong" });
        window.setTimeout(() => {
          setFlashTile((curr) => (curr?.index === idx ? null : curr));
        }, 320);

        const nextHearts = hearts - 1;
        setHearts(nextHearts);

        if (nextHearts <= 0) {
          onComplete({
            missionId: "echo-sequence",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Missed sequence on Round ${roundIdx + 1} at step ${stepCursor + 1}.`,
          });
          return;
        }

        setStepCursor(0);
        setHintCell(null);
        setStatusMsg(`Wrong tile — ${nextHearts} shields left. Replaying sequence...`);
        window.setTimeout(() => {
          setPhase("playback");
        }, 450);
      }
    },
    [hearts, onComplete, phase, roundIdx, score, sequence, soundEnabled, stepCursor]
  );

  const handleRef = useRef(handleTileClick);
  handleRef.current = handleTileClick;

  useEffect(() => {
    registerTileClick((idx) => handleRef.current(idx));
    return () => registerTileClick(null);
  }, [registerTileClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const cells: Board3DCell[] = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => {
      if (activeLitIdx === idx) return { index: idx, state: "lit" };
      if (flashTile && flashTile.index === idx) return { index: idx, state: flashTile.state };
      if (hintCell === idx) return { index: idx, state: "hint" };
      return { index: idx, state: "idle" };
    });

    return {
      kind: "grid",
      gridSize: GRID_SIZE,
      cells,
    };
  }, [activeLitIdx, flashTile, hintCell]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (phase !== "recall" || hintsLeft <= 0) return;
    const expected = sequence[stepCursor];
    if (expected === undefined) return;
    soundFx.hint(soundEnabled);
    setHintCell(expected);
    setHintsLeft((h) => h - 1);
    setStatusMsg("Hint highlighted the next tile in the sequence.");
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1.5">
        <div className="text-xs text-cyan-400 font-medium">
          Round {roundIdx + 1}/{ROUND_LENGTHS.length} · {sequence.length} Steps · {playerName}
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-lg font-bold text-white tabular-nums">
            {score} pts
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
            <span className="font-mono text-xs text-slate-300 ml-1 tabular-nums">
              {hearts}
            </span>
          </div>
        </div>
      </div>

      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,740px)] flex flex-col items-center">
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
              <ListOrdered className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">{statusMsg}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={phase !== "recall" || hintsLeft <= 0}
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
