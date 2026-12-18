import React from "react";
import { ArrowUpRight, Check, Lock } from "lucide-react";
import {
  MAX_TOTAL_STARS,
  NEON_THEMES,
  UPGRADES,
  getOperativeRank,
  getTotalStars,
} from "../data/missions";
import { NeonAccentId, PlayerProgress, UpgradeId } from "../types/game";

interface UpgradesLabProps {
  progress: PlayerProgress;
  onUpgrade: (id: UpgradeId) => void;
  onSelectTheme: (themeId: NeonAccentId) => void;
  onResetProgress: () => void;
}

export const UpgradesLab: React.FC<UpgradesLabProps> = ({
  progress,
  onUpgrade,
  onSelectTheme,
  onResetProgress,
}) => {
  const totalStars = getTotalStars(progress);
  const rank = getOperativeRank(totalStars);
  const totalUpgradeLevels = UPGRADES.reduce(
    (sum, u) => sum + (progress.upgrades[u.id] ?? 0),
    0
  );
  const maxUpgradeLevels = UPGRADES.reduce((sum, u) => sum + u.maxLevel, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white headline-balance">
            Upgrades
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Spend Intel Points earned from missions to upgrade gameplay tools, rewards, and 3D accent colors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-800 bg-[#111827]/92 px-5 py-3">
          <div>
            <div className="text-xs text-slate-400">Intel Points</div>
            <div className="font-mono text-xl font-bold text-amber-400 tabular-nums">
              {progress.intelPoints} IP
            </div>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <div className="text-xs text-slate-400">Upgrades</div>
            <div className="font-mono text-sm font-semibold text-cyan-400 tabular-nums">
              {totalUpgradeLevels}/{maxUpgradeLevels} Levels
            </div>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <div className="text-xs text-slate-400">Rank</div>
            <div className="text-sm font-semibold text-white">
              {rank} · {totalStars}/{MAX_TOTAL_STARS} Stars
            </div>
          </div>
        </div>
      </div>

      {/* 8 Gameplay Upgrades */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {UPGRADES.map((upg) => {
          const level = progress.upgrades[upg.id];
          const isMaxed = level >= upg.maxLevel;
          const nextCost = isMaxed ? null : upg.costs[level];
          const canAfford = nextCost !== null && progress.intelPoints >= nextCost;

          return (
            <div
              key={upg.id}
              className="rounded-xl border border-slate-800 bg-[#111827]/92 p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      {upg.name}
                    </h2>
                    <div className="text-xs text-cyan-400 mt-0.5">
                      {upg.subtitle} · Level {level}/{upg.maxLevel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {[1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`w-6 h-2 rounded-full ${
                          step <= level ? "bg-cyan-400" : "bg-slate-800"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                  {upg.description}
                </p>

                <div className="mt-4 space-y-1.5">
                  {upg.levelEffects.map((effect, idx) => {
                    const tier = idx + 1;
                    const unlocked = level >= tier;
                    return (
                      <div
                        key={tier}
                        className={`text-xs flex items-center gap-2 ${
                          unlocked ? "text-emerald-400" : "text-slate-500"
                        }`}
                      >
                        <span className="font-mono tabular-nums">Lv {tier}:</span>
                        <span>{effect}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                {isMaxed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <Check className="w-4 h-4" />
                    Max Level Active
                  </span>
                ) : (
                  <>
                    <span className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                      Cost: {nextCost} IP
                    </span>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUpgrade(upg.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Upgrade Lv {level + 1}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3D Accent Color */}
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Accent Color
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Changes the subtle accent lighting across the 3D board and center sculpture.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {NEON_THEMES.map((theme) => {
            const unlocked = totalStars >= theme.requiredStars;
            const active = progress.neonTheme === theme.id;

            return (
              <button
                key={theme.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectTheme(theme.id)}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? "border-cyan-500 bg-[#111827]/96"
                    : "border-slate-800 bg-[#111827]/88 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    {theme.name}
                  </span>
                  {active ? (
                    <span className="text-xs font-medium text-cyan-400">
                      Active
                    </span>
                  ) : !unlocked ? (
                    <Lock className="w-3.5 h-3.5 text-slate-500" />
                  ) : null}
                </div>
                <div className="text-xs text-slate-400 mt-1">{theme.desc}</div>
                <div
                  className="mt-3 h-2.5 rounded-full"
                  style={{ backgroundColor: theme.cssAccent }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
        <p className="text-xs text-slate-500">
          All mission progress and upgrades are saved locally on this device.
        </p>
        <button
          type="button"
          onClick={onResetProgress}
          className="text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
        >
          Reset Progress
        </button>
      </div>
    </div>
  );
};
