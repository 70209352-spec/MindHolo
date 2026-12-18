import React, { useEffect, useState } from "react";
import { Delete, Shield, Sparkles } from "lucide-react";
import { soundFx } from "../../lib/soundFx";
import { Board3DDescriptor, MissionOutcome, UpgradeLevels } from "../../types/game";

interface VaultCipherGameProps {
  playerName: string;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  onBoardChange: (board: Board3DDescriptor) => void;
  onComplete: (outcome: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => void;
}

interface GuessRow {
  digits: number[];
  exact: number;
  misplaced: number;
}

function generateSecretCode(): number[] {
  const pool = [1, 2, 3, 4, 5, 6];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 4);
}

export const VaultCipherGame: React.FC<VaultCipherGameProps> = ({
  playerName,
  upgrades,
  soundEnabled,
  onBoardChange,
  onComplete,
}) => {
  const [secret] = useState<number[]>(() => generateSecretCode());
  const [currentGuess, setCurrentGuess] = useState<number[]>([]);
  const [history, setHistory] = useState<GuessRow[]>([]);
  const [bestExact, setBestExact] = useState(0);
  const [turnsLeft, setTurnsLeft] = useState(7 + upgrades.chrono);
  const [shieldsLeft, setShieldsLeft] = useState(upgrades.shield);
  const [hintsLeft, setHintsLeft] = useState(upgrades.insight);
  const [revealedSlots, setRevealedSlots] = useState<Record<number, number>>({});
  const [score, setScore] = useState(0);
  const [statusMsg, setStatusMsg] = useState(
    "Align all 4 cipher rings (unique digits 1–6)."
  );

  useEffect(() => {
    onBoardChange({
      kind: "cipher",
      gridSize: 4,
      cells: [],
      cipherProgress: bestExact,
    });
  }, [bestExact, onBoardChange]);

  const handleDigitClick = (digit: number) => {
    if (currentGuess.length >= 4 || currentGuess.includes(digit)) return;
    soundFx.click(soundEnabled);
    setCurrentGuess((prev) => [...prev, digit]);
  };

  const handleBackspace = () => {
    if (currentGuess.length === 0) return;
    soundFx.click(soundEnabled);
    setCurrentGuess((prev) => prev.slice(0, -1));
  };

  const handleUseHint = () => {
    if (hintsLeft <= 0) return;
    const unrevealed = [0, 1, 2, 3].filter((i) => revealedSlots[i] === undefined);
    if (unrevealed.length === 0) return;
    soundFx.hint(soundEnabled);
    const slot = unrevealed[0];
    setRevealedSlots((prev) => ({ ...prev, [slot]: secret[slot] }));
    setHintsLeft((h) => h - 1);
    setStatusMsg(`Hint revealed slot ${slot + 1} as digit ${secret[slot]}.`);
  };

  const handleSubmitGuess = () => {
    if (currentGuess.length !== 4) return;

    let exact = 0;
    let misplaced = 0;
    currentGuess.forEach((digit, idx) => {
      if (secret[idx] === digit) exact++;
      else if (secret.includes(digit)) misplaced++;
    });

    const gain = exact * 20 + misplaced * 6;
    const nextScore = score + gain;
    setScore(nextScore);
    setBestExact((prev) => Math.max(prev, exact));

    const canShieldSave = exact === 0 && shieldsLeft > 0;
    const nextShields = canShieldSave ? shieldsLeft - 1 : shieldsLeft;
    const nextTurns = canShieldSave ? turnsLeft : turnsLeft - 1;

    setShieldsLeft(nextShields);
    setTurnsLeft(nextTurns);

    const updatedHistory = [{ digits: currentGuess, exact, misplaced }, ...history];
    setHistory(updatedHistory);
    setCurrentGuess([]);

    if (exact === 4) {
      soundFx.victory(soundEnabled);
      const stars = nextTurns >= 3 ? 3 : nextTurns >= 1 ? 2 : 1;
      onComplete({
        missionId: "vault-cipher",
        passed: true,
        stars,
        score: nextScore + 60,
        summaryNote: `Unlocked all 4 cipher rings (${secret.join("")}) in ${updatedHistory.length} attempts.`,
      });
      return;
    }

    if (nextTurns <= 0) {
      soundFx.error(soundEnabled);
      onComplete({
        missionId: "vault-cipher",
        passed: false,
        stars: 0,
        score: nextScore,
        summaryNote: `Vault locked out. The secret code was ${secret.join("")}.`,
      });
      return;
    }

    soundFx.click(soundEnabled);
    setStatusMsg(
      canShieldSave
        ? "Error Buffer absorbed a cold guess — attempts preserved."
        : `${exact} Exact · ${misplaced} Misplaced.`
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-20 pb-5 px-4 sm:px-6 max-w-[1100px] mx-auto">
      {/* Top Compact Status */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111827]/94 px-4 py-3">
        <div>
          <div className="text-xs text-cyan-400 font-medium">
            Player: {playerName} · {bestExact}/4 Rings Locked
          </div>
          <div className="text-sm text-slate-200 mt-0.5">{statusMsg}</div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Attempts</div>
            <div className="font-mono text-lg font-bold text-white tabular-nums">
              {turnsLeft}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-300 tabular-nums">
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
            Reveal ({hintsLeft})
          </button>
        </div>
      </div>

      {/* Bottom Docked Cipher Console (keeps center 3D rings visible above) */}
      <div className="pointer-events-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#111827]/94 p-4 space-y-3.5">
          <div className="grid grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((slot) => {
              const digit = currentGuess[slot];
              const lockedHint = revealedSlots[slot];
              return (
                <div
                  key={slot}
                  className={`h-13 rounded-xl border-2 flex items-center justify-center font-mono text-xl font-bold tabular-nums ${
                    digit !== undefined
                      ? "border-cyan-400 bg-cyan-500/15 text-white"
                      : lockedHint !== undefined
                      ? "border-amber-400/70 bg-amber-500/10 text-amber-300"
                      : "border-slate-700 bg-slate-900/80 text-slate-500"
                  }`}
                >
                  {digit !== undefined ? digit : lockedHint !== undefined ? lockedHint : "•"}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-6 gap-2">
            {[1, 2, 3, 4, 5, 6].map((num) => {
              const used = currentGuess.includes(num);
              return (
                <button
                  key={num}
                  type="button"
                  disabled={used || currentGuess.length >= 4}
                  onClick={() => handleDigitClick(num)}
                  className="h-11 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 disabled:opacity-35 font-mono text-base font-bold text-white transition-colors cursor-pointer"
                >
                  {num}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleBackspace}
              disabled={currentGuess.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <Delete className="w-4 h-4" />
              Erase
            </button>
            <button
              type="button"
              disabled={currentGuess.length !== 4}
              onClick={handleSubmitGuess}
              className="flex-1 py-2.5 text-xs font-semibold rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 transition-colors cursor-pointer"
            >
              Test Cipher Code
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#111827]/94 p-4">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Guess History ({history.length})
          </div>
          {history.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-700 rounded-xl">
              Enter 4 digits to begin aligning the 3D cipher rings.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {history.map((row, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/80 text-xs"
                >
                  <span className="font-mono font-bold text-white tracking-widest tabular-nums">
                    {row.digits.join(" ")}
                  </span>
                  <span className="font-mono tabular-nums">
                    <span className="text-emerald-400">{row.exact} Exact</span>
                    <span className="text-slate-600 mx-1.5">·</span>
                    <span className="text-amber-400">{row.misplaced} Misplaced</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
