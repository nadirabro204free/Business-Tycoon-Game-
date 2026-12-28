import { Landmark, ShieldCheck, Wallet } from 'lucide-react';
import React, { useState } from 'react';
import { computeLoanRate } from '../engine/simulation';
import { FinancialSummary, GameState } from '../types/game';
import { formatCurrency, formatSignedCurrency } from '../utils/format';
import { t } from '../utils/i18n';

interface FinancePanelProps {
  state: GameState;
  summary: FinancialSummary;
  onIssueLoan: (amount: number, termDays: number, fixed: boolean) => void;
  onRepayLoan: (loanId: string) => void;
  onTransferReserve: (direction: 'deposit' | 'withdraw', amount: number) => void;
}

const HistoryChart: React.FC<{ history: GameState['history'] }> = ({ history }) => {
  if (history.length < 2) {
    return (
      <div className="h-[190px] flex items-center justify-center text-xs text-slate-500">
        Advance a few trading days to plot Net Worth & Cash history.
      </div>
    );
  }
  const nwVals = history.map((h) => h.netWorth);
  const cashVals = history.map((h) => h.cash);
  const all = [...nwVals, ...cashVals];
  const min = Math.min(...all) * 0.94;
  const max = Math.max(...all) * 1.05;
  const span = Math.max(1000, max - min);
  const w = 660;
  const h = 190;
  const pad = 16;

  const toLine = (vals: number[]) =>
    vals
      .map((v, i) => {
        const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
        const y = pad + (1 - (v - min) / span) * (h - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[190px]">
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={pad}
          y1={pad + f * (h - pad * 2)}
          x2={w - pad}
          y2={pad + f * (h - pad * 2)}
          stroke="rgba(148,163,184,0.1)"
          strokeDasharray="4 4"
        />
      ))}
      <polyline points={toLine(nwVals)} fill="none" stroke="#D99B26" strokeWidth="2.4" strokeLinejoin="round" />
      <polyline points={toLine(cashVals)} fill="none" stroke="#38BDF8" strokeWidth="1.8" strokeLinejoin="round" opacity="0.85" />
    </svg>
  );
};

export const FinancePanel: React.FC<FinancePanelProps> = ({
  state,
  summary,
  onIssueLoan,
  onRepayLoan,
  onTransferReserve,
}) => {
  const [reserveAmt, setReserveAmt] = useState(25000);
  const fixedRate = computeLoanRate(state, 2.4);
  const varRate = computeLoanRate(state, 1.5);
  const maxDebtCap = Math.max(100000, Math.round(summary.netWorth * 1.15));
  const remainingBorrow = Math.max(0, maxDebtCap - summary.totalDebt);

  const treasuryRate =
    Math.max(1.5, state.macro.interestRate - 0.8) +
    (state.unlockedTech.includes('fin_treasury') ? 2.0 : 0) +
    (state.hiredExecs.includes('cfo') ? 1.5 : 0);

  const loanPackages = [
    { label: 'Working Capital Note', amount: 40000, termDays: 120, fixed: true, rate: fixedRate },
    { label: 'Expansion Facility', amount: 95000, termDays: 210, fixed: true, rate: Number((fixedRate + 0.3).toFixed(2)) },
    { label: 'Revolving Growth Line', amount: 60000, termDays: 150, fixed: false, rate: varRate },
  ];

  return (
    <div className="space-y-4 animate-panel-enter">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#121821] border border-white/8 p-4">
          <div className="text-xs text-slate-400">{t(state.language, 'creditRating')}</div>
          <div className="font-display text-2xl font-bold text-[#E5B24C] mt-1">{summary.creditRating}</div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
            Cap: {formatCurrency(maxDebtCap, true)}
          </div>
        </div>
        <div className="rounded-xl bg-[#121821] border border-white/8 p-4">
          <div className="text-xs text-slate-400">{t(state.language, 'debtRatio')}</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white mt-1">
            {formatCurrency(summary.totalDebt, true)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
            {state.loans.length} active facilities
          </div>
        </div>
        <div className="rounded-xl bg-[#121821] border border-white/8 p-4">
          <div className="text-xs text-slate-400">{t(state.language, 'treasuryReserve')}</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400 mt-1">
            {formatCurrency(state.treasuryReserve, true)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
            Yield {treasuryRate.toFixed(1)}% APY
          </div>
        </div>
        <div className="rounded-xl bg-[#121821] border border-white/8 p-4">
          <div className="text-xs text-slate-400">Benchmark Interest Rate</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-sky-300 mt-1">
            {state.macro.interestRate.toFixed(2)}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
            Inflation {state.macro.inflationRate.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Charts & Daily P&L */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl bg-[#121821] border border-white/8 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">Capital Trajectory</h3>
            <div className="flex items-center gap-4 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#D99B26]" /> Net Worth
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-sky-400" /> Cash
              </span>
            </div>
          </div>
          <HistoryChart history={state.history} />
        </div>

        <div className="lg:col-span-5 rounded-xl bg-[#121821] border border-white/8 p-5 space-y-2.5">
          <h3 className="font-display text-base font-semibold text-white">Daily Income Statement</h3>
          <div className="space-y-1.5 text-xs pt-1">
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-300">Gross Operating Revenue</span>
              <span className="font-mono tabular-nums text-emerald-400">{formatSignedCurrency(summary.dailyRevenue, false)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-400">Operating Expenses (OPEX)</span>
              <span className="font-mono tabular-nums text-slate-200">-{formatCurrency(summary.dailyOpex)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-400">Site Payroll & Managers</span>
              <span className="font-mono tabular-nums text-slate-200">-{formatCurrency(summary.dailyWages)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-400">Executive Salaries</span>
              <span className="font-mono tabular-nums text-slate-200">-{formatCurrency(summary.dailyExecSalaries)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-400">Loan Interest Expense</span>
              <span className="font-mono tabular-nums text-rose-300">-{formatCurrency(summary.dailyLoanInterest)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-400">Treasury Yield & Dividends</span>
              <span className="font-mono tabular-nums text-emerald-300">
                +{formatCurrency(summary.dailyTreasuryYield + summary.dailyDividends)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/6">
              <span className="text-slate-400">Taxes & Public Dividend</span>
              <span className="font-mono tabular-nums text-slate-300">-{formatCurrency(summary.dailyTaxes)}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-semibold">
              <span className="text-white">Net Daily Profit</span>
              <span
                className={`font-mono tabular-nums ${
                  summary.dailyNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatSignedCurrency(summary.dailyNetProfit, false)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Corporate Loan Desk & Treasury Reserve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl bg-[#121821] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#D99B26]" />
              <span>Corporate Debt Facilities</span>
            </h3>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              Headroom: {formatCurrency(remainingBorrow, true)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {loanPackages.map((pkg) => {
              const allowed = pkg.amount <= remainingBorrow && state.loans.length < 4;
              return (
                <div key={pkg.label} className="rounded-lg bg-[#0E131B] border border-white/8 p-3.5 flex flex-col gap-2">
                  <div className="text-xs font-semibold text-white">{pkg.label}</div>
                  <div className="font-mono text-lg tabular-nums text-[#E5B24C]">{formatCurrency(pkg.amount, true)}</div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {pkg.rate}% {pkg.fixed ? 'Fixed' : 'Var'} · {pkg.termDays}d
                  </div>
                  <button
                    type="button"
                    disabled={!allowed}
                    onClick={() => onIssueLoan(pkg.amount, pkg.termDays, pkg.fixed)}
                    className={`mt-auto rounded-md py-1.5 text-xs font-semibold transition-colors ${
                      allowed
                        ? 'bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15]'
                        : 'bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {t(state.language, 'takeLoan')}
                  </button>
                </div>
              );
            })}
          </div>

          {state.loans.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/8">
              <div className="text-xs font-medium text-slate-300">Active Loans</div>
              {state.loans.map((loan) => {
                const canRepay = state.cash >= loan.remaining;
                return (
                  <div
                    key={loan.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg bg-[#0E131B] px-3 py-2 border border-white/6"
                  >
                    <div>
                      <span className="font-medium text-white">{loan.label}</span>
                      <span className="text-slate-500 ml-2 font-mono tabular-nums">
                        {loan.annualRate}% · {loan.daysRemaining}d left
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums text-rose-300">
                        {formatCurrency(loan.remaining)}
                      </span>
                      <button
                        type="button"
                        disabled={!canRepay}
                        onClick={() => onRepayLoan(loan.id)}
                        className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                          canRepay
                            ? 'bg-white/10 hover:bg-white/20 text-white'
                            : 'bg-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {t(state.language, 'repayLoan')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Treasury T-Bills */}
        <div className="lg:col-span-5 rounded-xl bg-[#121821] border border-white/8 p-5 flex flex-col gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{t(state.language, 'treasuryReserve')}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {state.language === 'ru'
                ? 'Extra cash ko mehfooz T-Bills mein rakh kar daily interest kamayein.'
                : 'Park idle cash in sovereign short-duration bills to earn steady daily yield with zero risk.'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Wallet className="w-4 h-4 text-sky-400" />
            <span className="font-mono tabular-nums">
              Cash: {formatCurrency(state.cash)} · Reserve: {formatCurrency(state.treasuryReserve)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {[10000, 25000, 50000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setReserveAmt(v)}
                className={`flex-1 rounded-md py-1.5 font-mono text-xs tabular-nums border transition-colors ${
                  reserveAmt === v
                    ? 'bg-[#D99B26]/15 border-[#D99B26] text-[#E5B24C]'
                    : 'bg-[#0E131B] border-white/8 text-slate-300 hover:border-white/20'
                }`}
              >
                {formatCurrency(v, true)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-auto">
            <button
              type="button"
              disabled={state.cash < reserveAmt}
              onClick={() => onTransferReserve('deposit', reserveAmt)}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                state.cash >= reserveAmt
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-white/5 text-slate-500 cursor-not-allowed'
              }`}
            >
              Deposit {formatCurrency(reserveAmt, true)}
            </button>
            <button
              type="button"
              disabled={state.treasuryReserve <= 0}
              onClick={() => onTransferReserve('withdraw', Math.min(reserveAmt, state.treasuryReserve))}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                state.treasuryReserve > 0
                  ? 'bg-white/10 hover:bg-white/20 text-white'
                  : 'bg-white/5 text-slate-500 cursor-not-allowed'
              }`}
            >
              Withdraw
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
