import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Heart, RotateCcw, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import {
  Board3DDescriptor,
  MissionOutcome,
  ShooterTarget3D,
  UpgradeLevels,
} from "../../types/game";

interface TargetShotGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  registerShooterClick: (handler: ((targetId: string) => void) | null) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
  onResetCamera: () => void;
}

interface RawTarget {
  label: string;
  isValid: boolean;
}

interface WaveSpec {
  title: string;
  rule: string;
  items: RawTarget[];
}

const WAVES: WaveSpec[] = [
  {
    title: "Wave 1 · Value Match",
    rule: "Shoot all 3 targets that equal 12",
    items: [
      { label: "3×4", isValid: true },
      { label: "6+6", isValid: true },
      { label: "18-6", isValid: true },
      { label: "5×3", isValid: false },
      { label: "7+4", isValid: false },
      { label: "16-5", isValid: false },
    ],
  },
  {
    title: "Wave 2 · Prime Targets",
    rule: "Shoot all 4 PRIME numbers",
    items: [
      { label: "7", isValid: true },
      { label: "11", isValid: true },
      { label: "13", isValid: true },
      { label: "19", isValid: true },
      { label: "9", isValid: false },
      { label: "12", isValid: false },
      { label: "15", isValid: false },
      { label: "21", isValid: false },
    ],
  },
  {
    title: "Wave 3 · Value Match",
    rule: "Shoot all 4 targets that equal 24",
    items: [
      { label: "4×6", isValid: true },
      { label: "8×3", isValid: true },
      { label: "30-6", isValid: true },
      { label: "19+5", isValid: true },
      { label: "5×5", isValid: false },
      { label: "7×3", isValid: false },
      { label: "18+4", isValid: false },
      { label: "29-6", isValid: false },
    ],
  },
];

interface TargetNode {
  id: string;
  label: string;
  isValid: boolean;
  x: number;
  y: number;
  z: number;
  hit: boolean;
  wrongFlash: boolean;
}

function buildWaveNodes(waveIdx: number): TargetNode[] {
  const wave = WAVES[waveIdx];
  const shuffled = [...wave.items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const count = shuffled.length;
  const cols = count <= 6 ? 3 : 4;
  const xSpan = count <= 6 ? 2.85 : 2.35;

  return shuffled.map((item, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = (col - (cols - 1) / 2) * xSpan;
    const y = row === 0 ? 2.85 : 1.25;
    const z = row === 0 ? -0.8 : 0.4;
    return {
      id: `w${waveIdx}-${idx}`,
      label: item.label,
      isValid: item.isValid,
      x,
      y,
      z,
      hit: false,
      wrongFlash: false,
    };
  });
}

export const TargetShotGame: React.FC<TargetShotGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  registerShooterClick,
  onComplete,
  onResetCamera,
}) => {
  const [waveIdx, setWaveIdx] = useState(0);
  const [nodes, setNodes] = useState<TargetNode[]>(() => buildWaveNodes(0));
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(70 + upgrades.chrono * 15);
  const [hearts, setHearts] = useState(2 + upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [hintId, setHintId] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [statusMsg, setStatusMsg] = useState(WAVES[0].rule);

  const wave = WAVES[waveIdx];
  const maxHearts = 2 + upgrades.shield;

  const validTotal = useMemo(() => nodes.filter((n) => n.isValid).length, [nodes]);
  const validHit = useMemo(
    () => nodes.filter((n) => n.isValid && n.hit).length,
    [nodes]
  );

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          soundFx.error(soundEnabled);
          onComplete({
            missionId: "target-shot",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Timer ended on Wave ${waveIdx + 1}/${WAVES.length}.`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, onComplete, score, soundEnabled, waveIdx]);

  const handleTargetShot = useCallback(
    (targetId: string) => {
      if (finished) return;
      const target = nodes.find((n) => n.id === targetId);
      if (!target || target.hit) return;

      soundFx.shoot(soundEnabled);

      if (target.isValid) {
        const nextNodes = nodes.map((n) =>
          n.id === targetId ? { ...n, hit: true, wrongFlash: false } : n
        );
        const nextScore = score + 25;
        setNodes(nextNodes);
        setScore(nextScore);
        if (hintId === targetId) setHintId(null);

        window.setTimeout(() => soundFx.success(soundEnabled), 55);

        const allCleared = nextNodes.filter((n) => n.isValid).every((n) => n.hit);
        if (allCleared) {
          if (waveIdx + 1 >= WAVES.length) {
            setFinished(true);
            soundFx.victory(soundEnabled);
            const stars = timeLeft >= 30 && hearts >= 2 ? 3 : timeLeft >= 12 ? 2 : 1;
            onComplete({
              missionId: "target-shot",
              passed: true,
              stars,
              score: nextScore + timeLeft * 2,
              summaryNote: `Cleared all ${WAVES.length} target waves with ${timeLeft}s remaining.`,
            });
            return;
          }

          const nextWave = waveIdx + 1;
          setStatusMsg(`Wave ${nextWave} cleared! Loading next targets...`);
          window.setTimeout(() => {
            setWaveIdx(nextWave);
            setNodes(buildWaveNodes(nextWave));
            setHintId(null);
            setStatusMsg(WAVES[nextWave].rule);
          }, 420);
        } else {
          const hitNow = nextNodes.filter((n) => n.isValid && n.hit).length;
          setStatusMsg(`Target hit (${hitNow}/${validTotal}) — ${wave.rule}`);
        }
      } else {
        window.setTimeout(() => soundFx.error(soundEnabled), 45);
        setNodes((prev) =>
          prev.map((n) => (n.id === targetId ? { ...n, wrongFlash: true } : n))
        );
        window.setTimeout(() => {
          setNodes((prev) =>
            prev.map((n) => (n.id === targetId ? { ...n, wrongFlash: false } : n))
          );
        }, 360);

        const nextHearts = hearts - 1;
        setHearts(nextHearts);

        if (nextHearts <= 0) {
          setFinished(true);
          onComplete({
            missionId: "target-shot",
            passed: false,
            stars: 0,
            score,
            summaryNote: `Shields depleted on Wave ${waveIdx + 1} (${wave.title}).`,
          });
          return;
        }

        setStatusMsg(`Decoy hit! ${nextHearts} shields remaining — ${wave.rule}`);
      }
    },
    [
      finished,
      hearts,
      hintId,
      nodes,
      onComplete,
      score,
      soundEnabled,
      timeLeft,
      validTotal,
      wave.rule,
      wave.title,
      waveIdx,
    ]
  );

  const handleRef = useRef(handleTargetShot);
  handleRef.current = handleTargetShot;

  useEffect(() => {
    registerShooterClick((id) => handleRef.current(id));
    return () => registerShooterClick(null);
  }, [registerShooterClick]);

  const boardDescriptor = useMemo<Board3DDescriptor>(() => {
    const shooterTargets: ShooterTarget3D[] = nodes.map((n) => ({
      id: n.id,
      label: n.label,
      x: n.x,
      y: n.y,
      z: n.z,
      state: n.hit
        ? "hit"
        : n.wrongFlash
        ? "wrong"
        : hintId === n.id
        ? "hint"
        : "active",
    }));

    return {
      kind: "shooter",
      gridSize: 4,
      cells: [],
      shooterTargets,
    };
  }, [hintId, nodes]);

  useEffect(() => {
    onBoardChange(boardDescriptor);
  }, [boardDescriptor, onBoardChange]);

  const handleUseHint = () => {
    if (hintsLeft <= 0) return;
    const candidate = nodes.find((n) => n.isValid && !n.hit);
    if (!candidate) return;
    soundFx.hint(soundEnabled);
    setHintId(candidate.id);
    setHintsLeft((h) => h - 1);
    setStatusMsg(`Hint highlighted target "${candidate.label}" in amber.`);
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-20 left-4 sm:left-6 z-20 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3 space-y-1.5">
        <div className="text-xs text-cyan-400 font-medium">
          {wave.title} · {playerName}
        </div>
        <div className="text-sm font-semibold text-white">{wave.rule}</div>
        <div className="flex items-center gap-4 pt-0.5">
          <div
            className={`font-mono text-lg font-bold tabular-nums ${
              timeLeft <= 15 ? "text-rose-400" : "text-white"
            }`}
          >
            {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
          </div>
          <div className="font-mono text-sm text-emerald-400 tabular-nums">
            {validHit}/{validTotal} Targets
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
              <Crosshair className="w-4 h-4 text-cyan-400 shrink-0" />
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
