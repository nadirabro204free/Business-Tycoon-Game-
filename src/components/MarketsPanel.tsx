import { ArrowDownRight, ArrowUpRight, BellRing, TrendingUp } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { IPO_NET_WORTH_REQ } from '../engine/simulation';
import { FinancialSummary, GameState, StockAsset } from '../types/game';
import { formatCurrency, formatPercent, formatSignedCurrency } from '../utils/format';
import { t } from '../utils/i18n';

interface MarketsPanelProps {
  state: GameState;
  summary: FinancialSummary;
  onTradeStock: (stockId: string, side: 'buy' | 'sell', shares: number) => void;
  onLaunchIpo: () => void;
  onBuybackEquity: () => void;
  onSetDividendRate: (rate: number) => void;
}

const MiniSparkline: React.FC<{ data: number[]; color: string }> = ({ data, color }) => {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = Math.max(0.01, max - min);
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * 96;
      const y = 26 - ((v - min) / span) * 22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox="0 0 96 28" className="w-24 h-7 shrink-0">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
};

const AreaChart: React.FC<{ asset: StockAsset }> = ({ asset }) => {
  const data = asset.history;
  const min = Math.min(...data) * 0.98;
  const max = Math.max(...data) * 1.02;
  const span = Math.max(0.01, max - min);
  const w = 640;
  const h = 190;
  const padX = 12;
  const padY = 16;

  const points = data.map((v, i) => ({
    x: padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2),
    y: padY + (1 - (v - min) / span) * (h - padY * 2),
    v,
  }));
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${padX},${h - padY} ${line} ${w - padX},${h - padY}`;
  const isUp = asset.price >= asset.history[0];
  const stroke = isUp ? '#10B981' : '#EF4444';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[180px] sm:h-[200px]">
      <defs>
        <linearGradient id={`grad-${asset.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={padX}
          y1={padY + f * (h - padY * 2)}
          x2={w - padX}
          y2={padY + f * (h - padY * 2)}
          stroke="rgba(148,163,184,0.1)"
          strokeDasharray="4 4"
        />
      ))}
      <polygon points={area} fill={`url(#grad-${asset.id})`} />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
      {points.length > 0 && (
        <circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r="4"
          fill={stroke}
          stroke="#0B0F15"
          strokeWidth="2"
        />
      )}
    </svg>
  );
};

export const MarketsPanel: React.FC<MarketsPanelProps> = ({
  state,
  summary,
  onTradeStock,
  onLaunchIpo,
  onBuybackEquity,
  onSetDividendRate,
}) => {
  const [selectedId, setSelectedId] = useState<string>(state.stocks[0]?.id || 'vanguard');
  const [orderQty, setOrderQty] = useState<number>(10);

  const selected = state.stocks.find((s) => s.id === selectedId) || state.stocks[0];
  const dayDeltaPct = selected.prevPrice > 0 ? ((selected.price - selected.prevPrice) / selected.prevPrice) * 100 : 0;
  const maxBuyShares = Math.floor(state.cash / Math.max(0.01, selected.price));
  const positionVal = selected.sharesOwned * selected.price;
  const positionGain = selected.sharesOwned * (selected.price - selected.avgCost);
  const ipoProceeds = Math.round(summary.netWorth * 0.28);

  const leaderboard = useMemo(() => {
    const rivals = state.stocks
      .filter((s) => s.category === 'rival')
      .map((r) => ({
        name: r.name,
        symbol: r.symbol,
        value: Math.round(r.price * r.totalShares),
        color: r.color,
        isPlayer: false,
      }));
    return [
      {
        name: state.companyName,
        symbol: state.ticker,
        value: Math.max(0, summary.netWorth),
        color: '#D99B26',
        isPlayer: true,
      },
      ...rivals,
    ].sort((a, b) => b.value - a.value);
  }, [state.stocks, state.companyName, state.ticker, summary.netWorth]);

  const maxLeaderVal = Math.max(1, ...leaderboard.map((l) => l.value));

  return (
    <div className="space-y-4 animate-panel-enter">
      {/* Top Grid: Selected chart + trade ticket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl bg-[#121821] border border-white/8 p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="font-mono font-semibold text-white">{selected.symbol}</span>
                <span aria-hidden="true">·</span>
                <span>{selected.category === 'rival' ? 'Rival Corporation' : selected.category === 'player' ? 'Your Holding' : 'Index / Commodity ETF'}</span>
                <span aria-hidden="true">·</span>
                <span>Yield {selected.dividendYield.toFixed(1)}%</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-white mt-0.5">{selected.name}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {state.language === 'ru' ? selected.descriptionRu : selected.description}
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                ${selected.price.toFixed(2)}
              </div>
              <div
                className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                  dayDeltaPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {dayDeltaPct >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                {formatPercent(dayDeltaPct, 2)} today
              </div>
            </div>
          </div>

          <div className="border-t border-white/6 pt-2">
            <AreaChart asset={selected} />
          </div>

          {/* Order bar (only for tradeable non-player assets) */}
          {selected.category !== 'player' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/8">
              <div className="flex items-center gap-2">
                <label htmlFor="order-qty" className="text-xs text-slate-400">
                  Shares
                </label>
                <input
                  id="order-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, maxBuyShares, selected.sharesOwned)}
                  value={orderQty}
                  onChange={(e) => setOrderQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                  className="w-20 rounded-md bg-[#0B0F15] border border-white/12 px-2.5 py-1.5 font-mono text-xs tabular-nums text-white focus:outline-none focus:border-[#D99B26]"
                />
                <div className="flex items-center gap-1">
                  {[10, 50, 100].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setOrderQty(q)}
                      className="rounded bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px] font-mono text-slate-300 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setOrderQty(Math.max(1, maxBuyShares))}
                    className="rounded bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px] font-mono text-[#E5B24C] transition-colors"
                  >
                    MAX
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-400 mr-1">
                  {formatCurrency(orderQty * selected.price)}
                </span>
                <button
                  type="button"
                  disabled={orderQty > maxBuyShares || orderQty <= 0}
                  onClick={() => onTradeStock(selected.id, 'buy', orderQty)}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    orderQty <= maxBuyShares && orderQty > 0
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {t(state.language, 'buyShares')}
                </button>
                <button
                  type="button"
                  disabled={selected.sharesOwned <= 0}
                  onClick={() => onTradeStock(selected.id, 'sell', Math.min(orderQty, selected.sharesOwned))}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected.sharesOwned > 0
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {t(state.language, 'sellShares')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/8 text-xs text-slate-300">
              <span>
                Public float: <strong className="font-mono text-white">{state.ipoEquitySoldPct}%</strong>
              </span>
              <div className="flex items-center gap-3">
                <span className="text-slate-400">Dividend Policy</span>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  value={state.dividendRatePct}
                  onChange={(e) => onSetDividendRate(parseFloat(e.target.value))}
                  className="w-24 tycoon-slider"
                />
                <span className="font-mono text-[#E5B24C] w-9">{state.dividendRatePct.toFixed(1)}%</span>
              </div>
            </div>
          )}

          {selected.category !== 'player' && selected.sharesOwned > 0 && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-400 pt-1">
              <span>
                Owned: <strong className="font-mono text-white">{selected.sharesOwned} sh</strong>
              </span>
              <span>
                Avg Cost: <strong className="font-mono text-white">${selected.avgCost.toFixed(2)}</strong>
              </span>
              <span>
                Value: <strong className="font-mono text-white">{formatCurrency(positionVal)}</strong>
              </span>
              <span>
                Unrealized P&L:{' '}
                <strong className={`font-mono ${positionGain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatSignedCurrency(positionGain, false)}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Right column: IPO console + Rival Market Share */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl bg-[#121821] border border-white/8 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#D99B26]" />
                <span>{state.ipoLaunched ? `${state.ticker} Public Listing` : 'Corporate IPO Desk'}</span>
              </h3>
            </div>

            {!state.ipoLaunched ? (
              <>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {state.language === 'ru'
                    ? `$250K Net Worth par apni company ko Stock Exchange par list karein aur 25% shares bech kar bara capital uthayein.`
                    : `Float 25% equity on the Meridian Exchange once Net Worth passes ${formatCurrency(IPO_NET_WORTH_REQ, true)} to unlock massive expansion capital.`}
                </p>
                <div className="flex justify-between text-xs font-mono tabular-nums py-2 border-y border-white/6">
                  <span className="text-slate-400">Est. IPO Proceeds</span>
                  <span className="text-[#E5B24C] font-semibold">{formatCurrency(ipoProceeds, true)}</span>
                </div>
                <button
                  type="button"
                  disabled={summary.netWorth < IPO_NET_WORTH_REQ}
                  onClick={onLaunchIpo}
                  className={`w-full rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    summary.netWorth >= IPO_NET_WORTH_REQ
                      ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {summary.netWorth >= IPO_NET_WORTH_REQ
                    ? t(state.language, 'launchIpo')
                    : `Requires ${formatCurrency(IPO_NET_WORTH_REQ, true)} Net Worth`}
                </button>
              </>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Share Price</span>
                  <span className="font-mono tabular-nums text-white font-semibold">${state.ipoPrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Public Float Sold</span>
                  <span className="font-mono tabular-nums text-[#E5B24C]">{state.ipoEquitySoldPct}%</span>
                </div>
                <button
                  type="button"
                  disabled={state.ipoEquitySoldPct <= 0 || state.cash < Math.round(summary.netWorth * 0.06)}
                  onClick={onBuybackEquity}
                  className={`w-full rounded-lg py-2 text-xs font-semibold transition-colors ${
                    state.ipoEquitySoldPct > 0 && state.cash >= Math.round(summary.netWorth * 0.06)
                      ? 'bg-white/10 hover:bg-white/15 text-white border border-white/12'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Buy Back 5% Equity ({formatCurrency(Math.round(summary.netWorth * 0.06), true)})
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#121821] border border-white/8 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Market Share Leaderboard</span>
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#E5B24C]">{summary.marketSharePct}%</span>
            </div>
            <div className="space-y-3">
              {leaderboard.map((item, idx) => (
                <div key={item.symbol} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`truncate ${item.isPlayer ? 'text-[#E5B24C] font-semibold' : 'text-slate-200'}`}>
                      {idx + 1}. {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-300 shrink-0 ml-2">
                      {formatCurrency(item.value, true)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, Math.round((item.value / maxLeaderVal) * 100))}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Market ticker table */}
      <div className="rounded-xl bg-[#121821] border border-white/8 overflow-hidden">
        <div className="px-5 py-3 border-b border-white/8 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-white">Exchange Listings</h3>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            Portfolio: {formatCurrency(summary.portfolioValue, true)} · Div {formatSignedCurrency(summary.dailyDividends)}/d
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400">
                <th className="py-2.5 px-5 font-medium">Ticker / Company</th>
                <th className="py-2.5 px-3 font-medium">Trend</th>
                <th className="py-2.5 px-3 font-medium text-right">Price</th>
                <th className="py-2.5 px-3 font-medium text-right">Change</th>
                <th className="py-2.5 px-3 font-medium text-right">Yield</th>
                <th className="py-2.5 px-5 font-medium text-right">Holdings</th>
              </tr>
            </thead>
            <tbody>
              {state.stocks.map((st) => {
                const delta = st.prevPrice > 0 ? ((st.price - st.prevPrice) / st.prevPrice) * 100 : 0;
                const active = st.id === selected.id;
                return (
                  <tr
                    key={st.id}
                    onClick={() => setSelectedId(st.id)}
                    className={`border-b border-white/6 last:border-b-0 cursor-pointer transition-colors ${
                      active ? 'bg-[#D99B26]/10' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-2.5 px-5">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: st.color }} />
                        <div>
                          <div className="font-mono font-semibold text-white">{st.symbol}</div>
                          <div className="text-[11px] text-slate-400">{st.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <MiniSparkline data={st.history.slice(-18)} color={delta >= 0 ? '#10B981' : '#EF4444'} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">${st.price.toFixed(2)}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                        delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatPercent(delta, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                      {st.dividendYield.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-200">
                      {st.category === 'player'
                        ? `${100 - state.ipoEquitySoldPct}% ctrl`
                        : st.sharesOwned > 0
                        ? `${st.sharesOwned} sh`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
