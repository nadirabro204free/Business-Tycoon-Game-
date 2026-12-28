import {
  ArrowUpCircle,
  Building2,
  CheckCircle2,
  Link2,
  Trash2,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import React, { useState } from 'react';
import { BUSINESS_LIST, BUSINESS_MAP, DISTRICTS } from '../data/gameData';
import { calculatePlotMetrics, getNeighbors, getUpgradeCost } from '../engine/simulation';
import { BuildingInstance, BusinessTypeId, GameState, PlotState } from '../types/game';
import { formatCurrency, formatSignedCurrency } from '../utils/format';
import { t } from '../utils/i18n';

interface PlotInspectorProps {
  state: GameState;
  plot: PlotState | null;
  onBuyLand: (plotId: number) => void;
  onConstruct: (plotId: number, type: BusinessTypeId) => void;
  onUpdateBuilding: (plotId: number, patch: Partial<BuildingInstance>) => void;
  onUpgrade: (plotId: number) => void;
  onHireManager: (plotId: number) => void;
  onDemolish: (plotId: number) => void;
}

export const PlotInspector: React.FC<PlotInspectorProps> = ({
  state,
  plot,
  onBuyLand,
  onConstruct,
  onUpdateBuilding,
  onUpgrade,
  onHireManager,
  onDemolish,
}) => {
  const [confirmSell, setConfirmSell] = useState(false);

  if (!plot) {
    return (
      <aside className="rounded-xl bg-[#121821] border border-white/8 p-5 flex flex-col justify-center items-center text-center h-full min-h-[280px]">
        <Building2 className="w-8 h-8 text-slate-500 mb-3" />
        <h3 className="font-display text-base font-semibold text-white">
          {state.language === 'ru' ? 'Plot Inspector' : 'Plot Inspector'}
        </h3>
        <p className="text-xs text-slate-400 mt-1.5 max-w-[240px] leading-relaxed">
          {t(state.language, 'noSelection')}
        </p>
      </aside>
    );
  }

  const district = DISTRICTS[plot.district];
  const neighbors = getNeighbors(plot, state.plots).filter((n) => n.building && n.building.constructionDaysLeft === 0);

  // Case 1: Unowned land
  if (!plot.owned) {
    const canAfford = state.cash >= plot.landCost;
    return (
      <aside className="rounded-xl bg-[#121821] border border-white/8 p-5 flex flex-col gap-4 animate-panel-enter h-full">
        <div>
          <p className="text-xs text-slate-400">
            {state.language === 'ru' ? district.nameRu : district.name} · Lot {plot.col + 1}-{plot.row + 1}
          </p>
          <h3 className="font-display text-lg font-semibold text-white mt-0.5">
            {t(state.language, 'emptyPlot')}
          </h3>
        </div>

        <div className="py-3 border-y border-white/8 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">{state.language === 'ru' ? 'District Bonus' : 'District Specialty'}</span>
            <span className="text-[#E5B24C] font-medium text-right">
              {state.language === 'ru' ? district.bonusLabelRu : district.bonusLabel}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{state.language === 'ru' ? 'Qareebi Businesses' : 'Adjacent Active Sites'}</span>
            <span className="font-mono tabular-nums text-white">{neighbors.length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{state.language === 'ru' ? 'Zameen Ki Qeemat' : 'Acquisition Price'}</span>
            <span className="font-mono tabular-nums text-white font-semibold">{formatCurrency(plot.landCost)}</span>
          </div>
        </div>

        {neighbors.length > 0 && (
          <div className="text-xs text-slate-300 space-y-1">
            <div className="text-slate-400 font-medium">
              {state.language === 'ru' ? 'Adjacent sites (Synergy ready):' : 'Nearby active businesses:'}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-300">
              {neighbors.map((nb) => {
                const def = BUSINESS_MAP[nb.building!.type];
                return (
                  <span key={nb.id} className="font-mono text-[#E5B24C]">
                    {def.name}
                    {nb !== neighbors[neighbors.length - 1] ? ' ·' : ''}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={!canAfford}
          onClick={() => onBuyLand(plot.id)}
          className={`w-full rounded-lg py-2.5 px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
            canAfford
              ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
              : 'bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          {t(state.language, 'buyPlot')} · {formatCurrency(plot.landCost, true)}
        </button>

        {!canAfford && (
          <p className="text-[11px] text-rose-400">
            {state.language === 'ru'
              ? 'Cash kam hai. Finance tab se loan le sakte hain.'
              : 'Insufficient cash. Consider issuing a corporate loan in Finance.'}
          </p>
        )}
      </aside>
    );
  }

  // Case 2: Owned empty lot -> Build Menu
  if (!plot.building) {
    return (
      <aside className="rounded-xl bg-[#121821] border border-white/8 p-4 flex flex-col gap-3 animate-panel-enter h-full overflow-hidden">
        <div className="shrink-0">
          <p className="text-xs text-slate-400">
            {state.language === 'ru' ? district.nameRu : district.name} · Lot {plot.col + 1}-{plot.row + 1}
          </p>
          <h3 className="font-display text-lg font-semibold text-white">
            {state.language === 'ru' ? 'Naya Business Banayein' : 'Construct Property'}
          </h3>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
          {BUSINESS_LIST.map((biz) => {
            const canAfford = state.cash >= biz.buildCost;
            const preferredMatch = district.preferred.includes(biz.id);
            const synergyMatches = neighbors.filter((nb) => biz.synergiesWith.includes(nb.building!.type)).length;
            const projectedDaily = calculatePlotMetrics(state, plot, {
              id: 'preview',
              type: biz.id,
              tier: 1,
              constructionDaysLeft: 0,
              totalConstructionDays: biz.buildDays,
              priceMultiplier: 1,
              staffingLevel: 1,
              marketingLevel: 0,
              qualityLevel: 0,
              hasManager: false,
              managerCost: 0,
              managerSalary: 0,
              totalInvested: biz.buildCost,
              lifetimeProfit: 0,
              lastRevenue: 0,
              lastOpex: 0,
              lastWages: 0,
              lastNetProfit: 0,
              lastDemandPct: 100,
              lastSynergyPct: 0,
              lastDistrictPct: 0,
              efficiencyAlert: null,
            });

            return (
              <div
                key={biz.id}
                className="rounded-lg bg-[#0E131B] border border-white/8 hover:border-white/18 p-3 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: biz.color }}
                      />
                      <span className="text-sm font-semibold text-white truncate">
                        {state.language === 'ru' ? biz.nameRu : biz.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {state.language === 'ru' ? biz.descriptionRu : biz.description}
                    </p>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#E5B24C] shrink-0">
                    {formatCurrency(biz.buildCost, true)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-white/6 text-[11px]">
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className={projectedDaily.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {formatSignedCurrency(projectedDaily.netProfit)}/d
                    </span>
                    {(preferredMatch || synergyMatches > 0) && (
                      <span className="text-[#E5B24C] flex items-center gap-1">
                        <Link2 className="w-3 h-3" />
                        +{projectedDaily.synergyPct + projectedDaily.districtPct}%
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onConstruct(plot.id, biz.id)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      canAfford
                        ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
                        : 'bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {t(state.language, 'build')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    );
  }

  // Case 3: Owned with Active Building
  const b = plot.building;
  const def = BUSINESS_MAP[b.type];
  const upgradeCost = getUpgradeCost(b);
  const canUpgrade = b.tier < 5 && b.constructionDaysLeft === 0 && state.cash >= upgradeCost;
  const canHireManager = !b.hasManager && state.cash >= b.managerCost;
  const liquidationValue = Math.round(b.totalInvested * 0.65);

  const mktCost = 6500 + b.tier * 4500;
  const qualCost = 7500 + b.tier * 5000;

  return (
    <aside className="rounded-xl bg-[#121821] border border-white/8 p-4 flex flex-col gap-3.5 animate-panel-enter h-full overflow-y-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] text-slate-400">
            {state.language === 'ru' ? district.nameRu : district.name} · {def.shortTag} · Tier {b.tier}/5
          </div>
          <h3 className="font-display text-lg font-semibold text-white truncate">
            {def.tierNames[b.tier - 1]}
          </h3>
        </div>
        <span
          className="font-mono text-xs tabular-nums font-semibold px-2 py-1 rounded bg-white/5 border border-white/10 shrink-0"
          style={{ color: b.lastNetProfit >= 0 ? '#34D399' : '#F87171' }}
        >
          {b.constructionDaysLeft > 0 ? `${Math.ceil(b.constructionDaysLeft)}d` : `${formatSignedCurrency(b.lastNetProfit)}/d`}
        </span>
      </div>

      {/* Construction state */}
      {b.constructionDaysLeft > 0 ? (
        <div className="rounded-lg bg-[#0E131B] border border-[#D99B26]/35 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#E5B24C] font-medium">{t(state.language, 'underConstruction')}</span>
            <span className="font-mono tabular-nums text-white">{Math.ceil(b.constructionDaysLeft)}d left</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#D99B26] transition-all duration-200"
              style={{
                width: `${Math.max(8, Math.round((1 - b.constructionDaysLeft / Math.max(1, b.totalConstructionDays)) * 100))}%`,
              }}
            />
          </div>
        </div>
      ) : (
        <>
          {/* Alert line if any */}
          {b.efficiencyAlert && (
            <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{b.efficiencyAlert}</span>
            </div>
          )}

          {/* Unit Economics Table */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 py-2.5 border-y border-white/8 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Revenue</span>
              <span className="font-mono tabular-nums text-emerald-400">{formatCurrency(b.lastRevenue, true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">OPEX</span>
              <span className="font-mono tabular-nums text-slate-200">{formatCurrency(b.lastOpex, true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Payroll</span>
              <span className="font-mono tabular-nums text-slate-200">{formatCurrency(b.lastWages, true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Demand</span>
              <span className="font-mono tabular-nums text-white">{b.lastDemandPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{t(state.language, 'synergyBonus')}</span>
              <span className="font-mono tabular-nums text-[#E5B24C]">+{b.lastSynergyPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{t(state.language, 'districtBonus')}</span>
              <span className="font-mono tabular-nums text-sky-300">+{b.lastDistrictPct}%</span>
            </div>
          </div>

          {/* Pricing & Staffing Sliders */}
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">{t(state.language, 'priceLevel')}</span>
                <span className="font-mono tabular-nums text-[#E5B24C]">{Math.round(b.priceMultiplier * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.45}
                step={0.05}
                value={b.priceMultiplier}
                onChange={(e) => onUpdateBuilding(plot.id, { priceMultiplier: parseFloat(e.target.value) })}
                className="w-full tycoon-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">{t(state.language, 'staffing')}</span>
                <span className="font-mono tabular-nums text-white">{Math.round(b.staffingLevel * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.3}
                step={0.05}
                value={b.staffingLevel}
                onChange={(e) => onUpdateBuilding(plot.id, { staffingLevel: parseFloat(e.target.value) })}
                className="w-full tycoon-slider"
              />
            </div>
          </div>

          {/* Quick investment boosts: Marketing, Quality, Manager */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={b.marketingLevel >= 3 || state.cash < mktCost}
              onClick={() => onUpdateBuilding(plot.id, { marketingLevel: b.marketingLevel + 1 })}
              className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                b.marketingLevel < 3 && state.cash >= mktCost
                  ? 'bg-[#0E131B] border-white/12 hover:border-[#D99B26]/60 text-white'
                  : 'bg-[#0E131B]/50 border-white/6 text-slate-500 cursor-not-allowed'
              }`}
            >
              <div className="text-[11px] font-medium truncate">{t(state.language, 'marketing')}</div>
              <div className="font-mono text-[11px] tabular-nums text-[#E5B24C] mt-0.5">
                {b.marketingLevel >= 3 ? 'MAX Lv.3' : `Lv.${b.marketingLevel} → ${formatCurrency(mktCost, true)}`}
              </div>
            </button>

            <button
              type="button"
              disabled={b.qualityLevel >= 3 || state.cash < qualCost}
              onClick={() => onUpdateBuilding(plot.id, { qualityLevel: b.qualityLevel + 1 })}
              className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                b.qualityLevel < 3 && state.cash >= qualCost
                  ? 'bg-[#0E131B] border-white/12 hover:border-[#D99B26]/60 text-white'
                  : 'bg-[#0E131B]/50 border-white/6 text-slate-500 cursor-not-allowed'
              }`}
            >
              <div className="text-[11px] font-medium truncate">{t(state.language, 'quality')}</div>
              <div className="font-mono text-[11px] tabular-nums text-sky-300 mt-0.5">
                {b.qualityLevel >= 3 ? 'MAX Lv.3' : `Lv.${b.qualityLevel} → ${formatCurrency(qualCost, true)}`}
              </div>
            </button>
          </div>

          {/* Site Manager */}
          <button
            type="button"
            disabled={b.hasManager || !canHireManager}
            onClick={() => onHireManager(plot.id)}
            className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
              b.hasManager
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 cursor-default'
                : canHireManager
                ? 'bg-[#0E131B] border-white/12 hover:border-emerald-400/50 text-white'
                : 'bg-[#0E131B]/50 border-white/6 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-2 font-medium">
              {b.hasManager ? <CheckCircle2 className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
              {b.hasManager ? t(state.language, 'managerActive') : t(state.language, 'hireManager')}
            </span>
            <span className="font-mono tabular-nums">
              {b.hasManager ? '+12% Output' : formatCurrency(b.managerCost, true)}
            </span>
          </button>

          {/* Primary Tier Upgrade */}
          <button
            type="button"
            disabled={!canUpgrade}
            onClick={() => onUpgrade(plot.id)}
            className={`w-full flex items-center justify-center gap-2 rounded-lg py-2.5 px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              canUpgrade
                ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
                : 'bg-white/5 text-slate-500 cursor-not-allowed'
            }`}
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>
              {b.tier >= 5
                ? 'Max Tier Reached'
                : `${t(state.language, 'upgrade')} · ${formatCurrency(upgradeCost, true)}`}
            </span>
          </button>
        </>
      )}

      {/* Lifetime stat & safe liquidate */}
      <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-2 text-[11px] text-slate-400 mt-auto">
        <span className="font-mono tabular-nums">
          Lifetime: {formatSignedCurrency(b.lifetimeProfit)}
        </span>
        {!confirmSell ? (
          <button
            type="button"
            onClick={() => setConfirmSell(true)}
            className="flex items-center gap-1 text-rose-400 hover:text-rose-300 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t(state.language, 'sell')}</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setConfirmSell(false);
                onDemolish(plot.id);
              }}
              className="rounded bg-rose-600 hover:bg-rose-500 text-white px-2 py-0.5 font-medium whitespace-nowrap"
            >
              Confirm (+{formatCurrency(liquidationValue, true)})
            </button>
            <button
              type="button"
              onClick={() => setConfirmSell(false)}
              className="text-slate-400 hover:text-white px-1"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
