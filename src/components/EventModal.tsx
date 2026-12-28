import { AlertCircle } from 'lucide-react';
import React from 'react';
import { ActiveEvent, Language } from '../types/game';
import { formatCurrency } from '../utils/format';

interface EventModalProps {
  event: ActiveEvent;
  language: Language;
  cash: number;
  onChoose: (choiceId: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({ event, language, cash, onChoose }) => {
  const { card, offerAmount } = event;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#121821] border border-[#D99B26]/45 p-6 shadow-2xl space-y-5 animate-panel-enter">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[#D99B26]/15 text-[#E5B24C] shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#E5B24C] capitalize">
              Executive Decision · {card.category}
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-0.5">
              {language === 'ru' ? card.titleRu : card.title}
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              {language === 'ru' ? card.bodyRu : card.body}
            </p>
            {offerAmount && (
              <p className="mt-2 font-mono text-sm text-emerald-400">
                Bid valuation: {formatCurrency(offerAmount)}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {card.choices.map((choice) => {
            const cantAfford = Boolean(choice.cost && cash < choice.cost);
            return (
              <button
                key={choice.id}
                type="button"
                disabled={cantAfford}
                onClick={() => onChoose(choice.id)}
                className={`w-full text-left rounded-xl p-4 border transition-colors ${
                  cantAfford
                    ? 'bg-[#0B0F15]/60 border-white/6 opacity-50 cursor-not-allowed'
                    : 'bg-[#0E131B] border-white/12 hover:border-[#D99B26]/70 hover:bg-[#161F2B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    {language === 'ru' ? choice.labelRu : choice.label}
                  </span>
                  {choice.cost && (
                    <span className="font-mono text-xs tabular-nums text-rose-300 shrink-0">
                      -{formatCurrency(choice.cost, true)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {language === 'ru' ? choice.detailRu : choice.detail}
                </p>
                <p className="text-[11px] font-mono text-[#E5B24C] mt-1.5">
                  {language === 'ru' ? choice.effectSummaryRu : choice.effectSummary}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
