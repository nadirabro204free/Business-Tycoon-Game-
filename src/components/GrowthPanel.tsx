import { Award, CheckCircle2, Cpu, Lock, Users } from 'lucide-react';
import React, { useState } from 'react';
import { EXECUTIVES, MILESTONES, TECH_UPGRADES } from '../data/gameData';
import { GameState } from '../types/game';
import { formatCurrency } from '../utils/format';

interface GrowthPanelProps {
  state: GameState;
  onUnlockTech: (techId: string) => void;
  onToggleExec: (execId: string) => void;
}

export const GrowthPanel: React.FC<GrowthPanelProps> = ({ state, onUnlockTech, onToggleExec }) => {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const ctoDiscount = state.hiredExecs.includes('cto') ? 0.8 : 1.0;

  const tracks: { id: 'automation' | 'brand' | 'finance'; title: string; subtitle: string; color: string }[] = [
    { id: 'automation', title: 'Automation', subtitle: 'OPEX, synergies & robotics', color: '#38BDF8' },
    { id: 'brand', title: 'Brand & Growth', subtitle: 'Demand, pricing & prestige', color: '#D99B26' },
    { id: 'finance', title: 'Capital Engineering', subtitle: 'Yields, debt & taxes', color: '#10B981' },
  ];

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Executive Board with photorealistic portraits */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D99B26]" />
              <span>Executive Board</span>
            </h2>
            <p className="text-xs text-slate-400">
              {state.language === 'ru'
                ? 'Mahir executives hire karein jo company ka munafa aur efficiency barhate hain.'
                : 'Recruit C-suite leaders for compounding bonuses across operations, marketing, R&D, and capital.'}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {state.hiredExecs.length}/{EXECUTIVES.length} Seated
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {EXECUTIVES.map((exec) => {
            const hired = state.hiredExecs.includes(exec.id);
            const canHire = !hired && state.cash >= exec.hireCost;
            return (
              <div
                key={exec.id}
                className={`rounded-xl border overflow-hidden flex flex-col transition-colors ${
                  hired ? 'bg-[#141D28] border-[#D99B26]/55' : 'bg-[#121821] border-white/8'
                }`}
              >
                <div className="relative h-44 bg-[#0D131B] overflow-hidden">
                  {!imgErrors[exec.id] ? (
                    <img
                      src={exec.portraitUrl}
                      alt={exec.name}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, [exec.id]: true }))}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display text-3xl font-bold text-[#D99B26]">
                      {exec.name.slice(0, 2)}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#121821] to-transparent" />
                  <div className="absolute bottom-2.5 left-3.5 right-3.5">
                    <div className="font-display text-base font-semibold text-white">{exec.name}</div>
                    <div className="text-[11px] text-[#E5B24C]">
                      {state.language === 'ru' ? exec.roleRu : exec.role}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 flex-1 flex flex-col gap-2.5 text-xs">
                  <p className="text-slate-400 leading-relaxed">
                    {state.language === 'ru' ? exec.summaryRu : exec.summary}
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-300">
                    {(state.language === 'ru' ? exec.bonusesRu : exec.bonuses).map((b) => (
                      <li key={b} className="flex items-start gap-1.5">
                        <span className="text-[#D99B26] mt-0.5">·</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-2 border-t border-white/6 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      ${exec.dailySalary}/d
                    </span>
                    <button
                      type="button"
                      disabled={!hired && !canHire}
                      onClick={() => onToggleExec(exec.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        hired
                          ? 'bg-emerald-500/15 text-emerald-300 hover:bg-rose-500/20 hover:text-rose-200'
                          : canHire
                          ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
                          : 'bg-white/5 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {hired ? 'Active (Release)' : `Hire · ${formatCurrency(exec.hireCost, true)}`}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* R&D Tech Tree */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" />
              <span>R&D Technology Tree</span>
            </h2>
            {state.hiredExecs.includes('cto') && (
              <p className="text-xs text-emerald-400">CTO Mei-Ling Chen active · 20% R&D discount applied</p>
            )}
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {state.unlockedTech.length}/{TECH_UPGRADES.length} Researched
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {tracks.map((tr) => {
            const items = TECH_UPGRADES.filter((u) => u.track === tr.id);
            return (
              <div key={tr.id} className="rounded-xl bg-[#121821] border border-white/8 p-4 space-y-3">
                <div className="pb-2 border-b border-white/8">
                  <div className="font-display text-base font-semibold text-white">{tr.title}</div>
                  <div className="text-[11px] text-slate-400">{tr.subtitle}</div>
                </div>
                <div className="space-y-2.5">
                  {items.map((tech) => {
                    const owned = state.unlockedTech.includes(tech.id);
                    const reqMet = !tech.requires || state.unlockedTech.includes(tech.requires);
                    const effCost = Math.round(tech.cost * ctoDiscount);
                    const canBuy = !owned && reqMet && state.cash >= effCost;
                    return (
                      <div
                        key={tech.id}
                        className={`rounded-lg p-3 border transition-colors ${
                          owned
                            ? 'bg-emerald-500/8 border-emerald-500/30'
                            : reqMet
                            ? 'bg-[#0E131B] border-white/10'
                            : 'bg-[#0B0F15]/60 border-white/5 opacity-60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-white">
                            {state.language === 'ru' ? tech.nameRu : tech.name}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums shrink-0" style={{ color: tr.color }}>
                            {state.language === 'ru' ? tech.effectLabelRu : tech.effectLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {state.language === 'ru' ? tech.descriptionRu : tech.description}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between">
                          {owned ? (
                            <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                            </span>
                          ) : !reqMet ? (
                            <span className="flex items-center gap-1 text-[11px] text-slate-500">
                              <Lock className="w-3 h-3" /> Requires previous node
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => onUnlockTech(tech.id)}
                              className={`rounded px-3 py-1 text-[11px] font-semibold transition-colors ${
                                canBuy
                                  ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
                                  : 'bg-white/5 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Research · {formatCurrency(effCost, true)}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Milestones */}
      <section className="rounded-xl bg-[#121821] border border-white/8 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#D99B26]" />
            <span>Empire Milestones</span>
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#E5B24C]">
            {state.achievedMilestones.length}/{MILESTONES.length} Completed
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MILESTONES.map((m) => {
            const done = state.achievedMilestones.includes(m.id);
            return (
              <div
                key={m.id}
                className={`rounded-lg p-3 border text-xs ${
                  done ? 'bg-[#D99B26]/10 border-[#D99B26]/45' : 'bg-[#0E131B] border-white/6 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold ${done ? 'text-[#E5B24C]' : 'text-slate-200'}`}>
                    {state.language === 'ru' ? m.titleRu : m.title}
                  </span>
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#E5B24C] shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {state.language === 'ru' ? m.descriptionRu : m.description}
                </p>
                <div className="font-mono text-[11px] tabular-nums text-emerald-400 mt-2">
                  Reward +{formatCurrency(m.rewardCash, true)}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
