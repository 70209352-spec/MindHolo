import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Star,
  User,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import { EchoSequenceGame } from "./components/games/EchoSequenceGame";
import { EquationRushGame } from "./components/games/EquationRushGame";
import { KnightSiegeGame } from "./components/games/KnightSiegeGame";
import { LightsFlipGame } from "./components/games/LightsFlipGame";
import { LogicSudokuGame } from "./components/games/LogicSudokuGame";
import { MirrorCircuitGame } from "./components/games/MirrorCircuitGame";
import { NexusPathsGame } from "./components/games/NexusPathsGame";
import { PrimeSortGame } from "./components/games/PrimeSortGame";
import { ShadowSeekGame } from "./components/games/ShadowSeekGame";
import { SignalGridGame } from "./components/games/SignalGridGame";
import { TargetShotGame } from "./components/games/TargetShotGame";
import { VaultCipherGame } from "./components/games/VaultCipherGame";
import { NeonArenaCanvas } from "./components/three/NeonArenaCanvas";
import { UpgradesLab } from "./components/UpgradesLab";
import {
  INITIAL_PROGRESS,
  MAX_TOTAL_STARS,
  MISSIONS,
  UPGRADES,
  getFirstClearBonusIp,
  getMultiplierFactor,
  getOperativeRank,
  getPrecisionMultiplier,
  getSalvageRatio,
  getStarBonusIp,
  getTotalStars,
  isMissionUnlocked,
} from "./data/missions";
import { usePersistentState } from "./hooks/usePersistentState";
import { soundFx } from "./lib/soundFx";
import {
  Board3DDescriptor,
  GameState,
  MissionDef,
  MissionId,
  MissionOutcome,
  NeonAccentId,
  PlayerProgress,
  UpgradeId,
} from "./types/game";

const AMBIENT_BOARD: Board3DDescriptor = {
  kind: "ambient",
  gridSize: 4,
  cells: [],
};

export default function App() {
  const [rawProgress, setProgress] = usePersistentState<PlayerProgress>(
    "neonmind_3d_v1",
    INITIAL_PROGRESS
  );
  const progress = useMemo<PlayerProgress>(
    () => ({
      ...INITIAL_PROGRESS,
      ...rawProgress,
      upgrades: { ...INITIAL_PROGRESS.upgrades, ...(rawProgress.upgrades ?? {}) },
      missions: { ...INITIAL_PROGRESS.missions, ...(rawProgress.missions ?? {}) },
    }),
    [rawProgress]
  );

  const [gameState, setGameState] = useState<GameState>("TITLE_MENU");
  const [activeMissionId, setActiveMissionId] = useState<MissionId>("signal-grid");
  const [playNonce, setPlayNonce] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<MissionOutcome | null>(null);
  const [boardState, setBoardState] = useState<Board3DDescriptor>(AMBIENT_BOARD);
  const [resetCamTrigger, setResetCamTrigger] = useState(0);
  const [guideMission, setGuideMission] = useState<MissionDef | null>(null);

  const tileClickHandlerRef = useRef<((index: number) => void) | null>(null);
  const shooterClickHandlerRef = useRef<((targetId: string) => void) | null>(null);

  const registerTileClick = useCallback(
    (handler: ((index: number) => void) | null) => {
      tileClickHandlerRef.current = handler;
    },
    []
  );

  const registerShooterClick = useCallback(
    (handler: ((targetId: string) => void) | null) => {
      shooterClickHandlerRef.current = handler;
    },
    []
  );

  const handleBoardTileClick = useCallback((index: number) => {
    tileClickHandlerRef.current?.(index);
  }, []);

  const handleShooterTargetClick = useCallback((targetId: string) => {
    shooterClickHandlerRef.current?.(targetId);
  }, []);

  const totalStars = getTotalStars(progress);
  const operativeRank = getOperativeRank(totalStars);

  const activeMission =
    MISSIONS.find((m) => m.id === activeMissionId) ?? MISSIONS[0];

  const nextAvailableMission =
    MISSIONS.find(
      (m) => isMissionUnlocked(m.id, progress) && !progress.missions[m.id]?.passed
    ) ?? MISSIONS[MISSIONS.length - 1];

  const cameraPreset = useMemo<"overview" | "board" | "low" | "shooter">(() => {
    if (gameState === "UPGRADES") return "low";
    if (gameState === "PLAYING") {
      if (activeMissionId === "target-shot") return "shooter";
      if (
        activeMissionId === "signal-grid" ||
        activeMissionId === "nexus-paths" ||
        activeMissionId === "knight-siege" ||
        activeMissionId === "echo-sequence" ||
        activeMissionId === "lights-flip" ||
        activeMissionId === "prime-sort" ||
        activeMissionId === "shadow-seek" ||
        activeMissionId === "mirror-circuit" ||
        activeMissionId === "logic-sudoku"
      ) {
        return "board";
      }
      return "low";
    }
    return "overview";
  }, [activeMissionId, gameState]);

  const effectiveBoard = useMemo<Board3DDescriptor>(() => {
    if (gameState !== "PLAYING") return AMBIENT_BOARD;
    return boardState;
  }, [boardState, gameState]);

  const launchMission = (missionId: MissionId) => {
    soundFx.click(progress.soundEnabled);
    setActiveMissionId(missionId);
    setLastOutcome(null);
    setPlayNonce((n) => n + 1);
    setGameState("PLAYING");
    setResetCamTrigger((c) => c + 1);
  };

  const handleMissionComplete = useCallback(
    (raw: Omit<MissionOutcome, "baseIpEarned" | "bonusIpEarned">) => {
      const missionDef =
        MISSIONS.find((m) => m.id === raw.missionId) ?? MISSIONS[0];
      const existingRec = progress.missions?.[raw.missionId];
      const multiplier = getMultiplierFactor(progress.upgrades.amplifier);
      const starBonus = raw.passed
        ? raw.stars * getStarBonusIp(progress.upgrades.starBoost)
        : 0;
      const firstClearBonus =
        raw.passed && !existingRec?.passed
          ? getFirstClearBonusIp(progress.upgrades.firstWin)
          : 0;
      const boostedScore = Math.round(
        raw.score * getPrecisionMultiplier(progress.upgrades.precision)
      );

      const coreIp = raw.passed
        ? missionDef.baseRewardIp + raw.stars * 10
        : Math.round(
            missionDef.baseRewardIp * getSalvageRatio(progress.upgrades.salvage)
          );
      const preMultiplierIp = coreIp + starBonus + firstClearBonus;
      const totalIp = Math.round(preMultiplierIp * multiplier);
      const bonusIp = totalIp - coreIp;

      const fullOutcome: MissionOutcome = {
        ...raw,
        score: boostedScore,
        baseIpEarned: coreIp,
        bonusIpEarned: bonusIp,
      };

      setProgress((prev) => {
        const prevRec = prev.missions?.[raw.missionId] ?? {
          passed: false,
          bestStars: 0,
          attempts: 0,
          bestScore: 0,
        };
        return {
          ...INITIAL_PROGRESS,
          ...prev,
          intelPoints: prev.intelPoints + totalIp,
          missions: {
            ...INITIAL_PROGRESS.missions,
            ...(prev.missions ?? {}),
            [raw.missionId]: {
              passed: prevRec.passed || raw.passed,
              bestStars: Math.max(prevRec.bestStars, raw.stars),
              attempts: prevRec.attempts + 1,
              bestScore: Math.max(prevRec.bestScore, boostedScore),
            },
          },
        };
      });

      setLastOutcome(fullOutcome);
      setGameState("ROUND_SUMMARY");
    },
    [
      progress.missions,
      progress.upgrades.amplifier,
      progress.upgrades.firstWin,
      progress.upgrades.precision,
      progress.upgrades.salvage,
      progress.upgrades.starBoost,
      setProgress,
    ]
  );

  const handleBuyUpgrade = (id: UpgradeId) => {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return;
    const currentLvl = progress.upgrades[id];
    if (currentLvl >= def.maxLevel) return;
    const cost = def.costs[currentLvl];
    if (progress.intelPoints < cost) return;

    soundFx.upgrade(progress.soundEnabled);
    setProgress((prev) => ({
      ...prev,
      intelPoints: prev.intelPoints - cost,
      upgrades: {
        ...prev.upgrades,
        [id]: currentLvl + 1,
      },
    }));
  };

  const handleSelectTheme = (themeId: NeonAccentId) => {
    soundFx.click(progress.soundEnabled);
    setProgress((prev) => ({ ...prev, neonTheme: themeId }));
  };

  const handleResetProgress = () => {
    soundFx.click(progress.soundEnabled);
    setProgress({
      ...INITIAL_PROGRESS,
      playerName: progress.playerName,
      soundEnabled: progress.soundEnabled,
    });
  };

  const nextMissionIndex =
    MISSIONS.findIndex((m) => m.id === activeMissionId) + 1;
  const followingMission =
    nextMissionIndex > 0 && nextMissionIndex < MISSIONS.length
      ? MISSIONS[nextMissionIndex]
      : null;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#090D16] text-slate-100">
      {/* Persistent Full-Viewport 3D WebGL Scene */}
      <div className="fixed inset-0 z-0">
        <NeonArenaCanvas
          board={effectiveBoard}
          neonTheme={progress.neonTheme}
          upgrades={progress.upgrades}
          cameraPreset={cameraPreset}
          resetCameraTrigger={resetCamTrigger}
          onTileClick={handleBoardTileClick}
          onShooterTargetClick={handleShooterTargetClick}
        />
      </div>

      {/* 3-Zone Top Bar Contract (No backdrop-blur over WebGL) */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#090D16]/94">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setGameState("TITLE_MENU")}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            MdXMindHolo
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setGameState("MISSION_MAP")}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameState === "MISSION_MAP" || gameState === "PLAYING"
                  ? "border-cyan-400 text-white"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              Missions
            </button>
            <button
              type="button"
              onClick={() => setGameState("UPGRADES")}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameState === "UPGRADES"
                  ? "border-cyan-400 text-white"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              Upgrades
            </button>
            <button
              type="button"
              onClick={() => setGameState("TITLE_MENU")}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameState === "TITLE_MENU"
                  ? "border-cyan-400 text-white"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              Profile
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {gameState === "PLAYING" ? (
              <button
                type="button"
                onClick={() => setGameState("MISSION_MAP")}
                className="px-4 py-2 text-xs font-semibold text-slate-200 border border-slate-700 bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Missions
              </button>
            ) : (
              <button
                type="button"
                onClick={() => launchMission(nextAvailableMission.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-500 rounded-lg hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Play Mission {nextAvailableMission.number}
              </button>
            )}
          </div>
        </div>

        {/* Mobile nav */}
        <div className="md:hidden flex items-center gap-2 px-4 pb-2.5 overflow-x-auto border-t border-slate-800/80">
          {(
            [
              { state: "MISSION_MAP", label: "Missions" },
              { state: "UPGRADES", label: "Upgrades" },
              { state: "TITLE_MENU", label: "Profile" },
            ] as const
          ).map((item) => (
            <button
              key={item.state}
              type="button"
              onClick={() => setGameState(item.state)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                gameState === item.state
                  ? "bg-cyan-500 text-slate-950"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Overlay Layer (pointer-events-none on empty canvas areas so 3D drag/orbit works!) */}
      <main className="relative z-10 pointer-events-none max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* TITLE MENU */}
        {gameState === "TITLE_MENU" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end min-h-[calc(100vh-140px)]">
            <div className="pointer-events-auto lg:col-span-7 rounded-2xl border border-slate-800 bg-[#111827]/92 p-8 space-y-6">
              <div>
                <div className="text-xs font-medium text-cyan-400">
                  Single-Player 3D Puzzles · {operativeRank}
                </div>
                <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight mt-2 headline-balance">
                  Twelve Mind Missions in 3D.
                </h1>
                <p className="text-sm sm:text-base text-slate-300 mt-4 leading-relaxed max-w-xl">
                  Play through twelve focused logic, memory, symmetry, Sudoku, shooting, and hide-and-seek missions in a clean 3D workspace — with built-in How-to-Play guides and shared upgrades.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-slate-800">
                <div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">
                    {MISSIONS.length}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Missions</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                    {progress.intelPoints} IP
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Intel Balance</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-cyan-400 tabular-nums">
                    {totalStars}/{MAX_TOTAL_STARS}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Stars Earned</div>
                </div>
              </div>
            </div>

            {/* Single-Player Profile Card */}
            <div className="pointer-events-auto lg:col-span-5 rounded-2xl border border-slate-800 bg-[#111827]/92 p-8 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <User className="w-4 h-4 text-cyan-400" />
                  <span>Player Profile</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setProgress((prev) => ({
                      ...prev,
                      soundEnabled: !prev.soundEnabled,
                    }))
                  }
                  aria-label="Toggle sound effects"
                  className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  {progress.soundEnabled ? (
                    <>
                      <Volume2 className="w-4 h-4 text-cyan-400" />
                      Sound On
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-4 h-4 text-slate-500" />
                      Sound Off
                    </>
                  )}
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  maxLength={22}
                  value={progress.playerName}
                  onChange={(e) =>
                    setProgress((prev) => ({
                      ...prev,
                      playerName: e.target.value,
                    }))
                  }
                  placeholder="Player"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-700 bg-slate-950 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setGameState("MISSION_MAP")}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors cursor-pointer"
                >
                  View Missions
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setGameState("UPGRADES")}
                  className="w-full py-2.5 px-5 text-xs font-medium rounded-xl border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
                >
                  Upgrades ({progress.intelPoints} IP)
                </button>
              </div>

              <p className="text-[11px] text-slate-400 text-center">
                Drag on empty space to rotate the 3D scene.
              </p>
            </div>
          </div>
        )}

        {/* MISSION MAP */}
        {gameState === "MISSION_MAP" && (
          <div className="pointer-events-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111827]/92 px-6 py-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white headline-balance">
                  Missions
                </h1>
                <p className="text-sm text-slate-400 mt-0.5">
                  {progress.playerName || "Player"} · {operativeRank} ·{" "}
                  {totalStars}/{MAX_TOTAL_STARS} Stars
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="font-mono font-semibold text-amber-400 tabular-nums">
                  {progress.intelPoints} IP
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300 tabular-nums">
                  Time Lv {progress.upgrades.chrono} · Hints Lv{" "}
                  {progress.upgrades.insight} · Shield Lv {progress.upgrades.shield}
                </span>
                <button
                  type="button"
                  onClick={() => setGameState("UPGRADES")}
                  className="text-cyan-400 hover:text-cyan-300 font-semibold whitespace-nowrap cursor-pointer"
                >
                  Upgrades →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {MISSIONS.map((mission) => {
                const unlocked = isMissionUnlocked(mission.id, progress);
                const record = progress.missions[mission.id];

                return (
                  <div
                    key={mission.id}
                    className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
                      unlocked
                        ? "border-slate-800 bg-[#111827]/92"
                        : "border-slate-800/70 bg-[#111827]/70 opacity-65"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-cyan-400 tabular-nums">
                          Mission {mission.number} · {mission.genre}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((starNum) => (
                            <Star
                              key={starNum}
                              className={`w-3.5 h-3.5 ${
                                starNum <= record.bestStars
                                  ? "text-amber-400 fill-amber-400"
                                  : "text-slate-700"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <h2 className="text-xl font-bold text-white mt-2">
                        {mission.title}
                      </h2>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {mission.modeLabel}
                        {record.bestScore > 0 ? ` · Best: ${record.bestScore}` : ""}
                      </div>
                      <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
                        {mission.summary}
                      </p>
                      <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
                        {mission.howToPlay}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                      <span className="font-mono text-xs text-amber-400 tabular-nums">
                        {mission.baseRewardIp}+ IP
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.click(progress.soundEnabled);
                            setGuideMission(mission);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
                          How to Play
                        </button>

                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => launchMission(mission.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {record.passed ? "Replay" : "Play"}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <Lock className="w-3.5 h-3.5" />
                            M{Number(mission.number) - 1}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ACTIVE 3D GAMEPLAY */}
        {gameState === "PLAYING" && (
          <div key={playNonce}>
            {/* Top-Right Compact Guide + Sound + Restart Controls */}
            <div className="pointer-events-auto fixed top-20 right-4 sm:right-6 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.click(progress.soundEnabled);
                  setGuideMission(activeMission);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#111827]/94 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
                How to Play
              </button>
              <button
                type="button"
                onClick={() =>
                  setProgress((prev) => ({
                    ...prev,
                    soundEnabled: !prev.soundEnabled,
                  }))
                }
                aria-label="Toggle sound effects"
                className="p-2.5 rounded-lg border border-slate-800 bg-[#111827]/94 text-slate-300 hover:text-white cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-cyan-400" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => launchMission(activeMissionId)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#111827]/94 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>

            {activeMissionId === "signal-grid" && (
              <SignalGridGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "vault-cipher" && (
              <VaultCipherGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                onComplete={handleMissionComplete}
              />
            )}
            {activeMissionId === "nexus-paths" && (
              <NexusPathsGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "equation-rush" && (
              <EquationRushGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                onComplete={handleMissionComplete}
              />
            )}
            {activeMissionId === "knight-siege" && (
              <KnightSiegeGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "echo-sequence" && (
              <EchoSequenceGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "lights-flip" && (
              <LightsFlipGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "prime-sort" && (
              <PrimeSortGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "target-shot" && (
              <TargetShotGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerShooterClick={registerShooterClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "shadow-seek" && (
              <ShadowSeekGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "mirror-circuit" && (
              <MirrorCircuitGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
            {activeMissionId === "logic-sudoku" && (
              <LogicSudokuGame
                playerName={progress.playerName || "Player"}
                upgrades={progress.upgrades}
                soundEnabled={progress.soundEnabled}
                onBoardChange={setBoardState}
                registerTileClick={registerTileClick}
                onComplete={handleMissionComplete}
                onResetCamera={() => setResetCamTrigger((c) => c + 1)}
              />
            )}
          </div>
        )}

        {/* ROUND SUMMARY */}
        {gameState === "ROUND_SUMMARY" && lastOutcome && (
          <div className="pointer-events-auto max-w-lg mx-auto rounded-2xl border border-slate-800 bg-[#111827]/95 p-8 space-y-6 mt-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                {lastOutcome.passed ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-8 h-8 text-rose-400 shrink-0" />
                )}
                <div>
                  <div className="text-xs text-cyan-400">
                    Mission {activeMission.number} · {activeMission.title}
                  </div>
                  <h1 className="text-2xl font-bold text-white">
                    {lastOutcome.passed ? "Mission Cleared" : "Mission Failed"}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`w-5 h-5 ${
                      s <= lastOutcome.stars
                        ? "text-amber-400 fill-amber-400"
                        : "text-slate-700"
                    }`}
                  />
                ))}
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {lastOutcome.summaryNote}
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
                <div className="text-xs text-slate-400">Mission Score</div>
                <div className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
                  {lastOutcome.score}
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
                <div className="flex items-center gap-1.5 text-xs text-amber-300">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>Intel Awarded</span>
                </div>
                <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums mt-1">
                  +{lastOutcome.baseIpEarned + lastOutcome.bonusIpEarned} IP
                </div>
                {lastOutcome.bonusIpEarned > 0 && (
                  <div className="text-[11px] text-emerald-400 mt-0.5">
                    Includes +{lastOutcome.bonusIpEarned} upgrade bonus IP
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {lastOutcome.passed && followingMission && (
                <button
                  type="button"
                  onClick={() => launchMission(followingMission.id)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Next: {followingMission.title}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setGameState("UPGRADES")}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
              >
                Upgrades ({progress.intelPoints} IP)
              </button>

              <button
                type="button"
                onClick={() => launchMission(activeMissionId)}
                className="px-4 py-2.5 text-sm font-medium rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        )}

        {/* UPGRADES LAB */}
        {gameState === "UPGRADES" && (
          <div className="pointer-events-auto">
            <UpgradesLab
              progress={progress}
              onUpgrade={handleBuyUpgrade}
              onSelectTheme={handleSelectTheme}
              onResetProgress={handleResetProgress}
            />
          </div>
        )}
      </main>

      {/* HOW TO PLAY MODAL */}
      {guideMission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
          onClick={() => setGuideMission(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#111827] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-cyan-400">
                  Mission {guideMission.number} · {guideMission.genre} · {guideMission.modeLabel}
                </div>
                <h2 className="text-2xl font-bold text-white mt-1">
                  How to Play: {guideMission.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideMission(null)}
                aria-label="Close How to Play"
                className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {guideMission.summary}
            </p>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Step-by-Step Guide
              </div>
              <ol className="space-y-2">
                {guideMission.guideSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-200"
                  >
                    <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 rounded-md w-6 h-6 flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 space-y-1">
              <div className="text-xs font-semibold text-amber-300">
                Quick Example
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {guideMission.guideExample}
              </p>
            </div>

            <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
              <span>
                Active Boosts: Time Lv {progress.upgrades.chrono} · Hints Lv {progress.upgrades.insight} · Shield Lv {progress.upgrades.shield}
              </span>
              <span className="font-mono text-amber-400">
                Reward: {guideMission.baseRewardIp}+ IP
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setGuideMission(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                Close
              </button>
              {isMissionUnlocked(guideMission.id, progress) &&
                !(gameState === "PLAYING" && activeMissionId === guideMission.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = guideMission.id;
                      setGuideMission(null);
                      launchMission(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Play Mission {guideMission.number}
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
