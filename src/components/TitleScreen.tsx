import { ArrowRight, Building2, Download, Globe2, TrendingUp } from 'lucide-react';
import React, { useState } from 'react';
import { DIFFICULTY_PRESETS, SKYLINE_IMAGE } from '../data/gameData';
import { Difficulty, Language } from '../types/game';
import { formatCurrency } from '../utils/format';
import { t } from '../utils/i18n';

interface TitleScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  hasSave: boolean;
  savedSummary?: { companyName: string; day: number; netWorth: number; legacyLevel: number };
  onStartNew: (companyName: string, difficulty: Difficulty) => void;
  onContinue: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  language,
  onChangeLanguage,
  hasSave,
  savedSummary,
  onStartNew,
  onContinue,
}) => {
  const [companyName, setCompanyName] = useState(savedSummary?.companyName || 'Meridian Group');
  const [difficulty, setDifficulty] = useState<Difficulty>('venture');
  const [imgFailed, setImgFailed] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleZipDownload = async (path: string, filename: string) => {
    try {
      setDownloading(filename);
      const res = await fetch(path);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      window.location.href = path;
    } finally {
      setDownloading(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNew(companyName.trim() || 'Meridian Group', difficulty);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0B0F15] text-[#F1F5F9] flex flex-col">
      {/* Full-bleed atmospheric harbor skyline */}
      {!imgFailed ? (
        <img
          src={SKYLINE_IMAGE}
          alt="Harbor financial skyline at dusk"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(217,155,38,0.22),_rgba(11,15,21,1)_62%)]" />
      )}

      {/* Measured contrast scrim */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F15] via-[#0B0F15]/88 to-[#0B0F15]/45" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F15] via-transparent to-[#0B0F15]/60" />

      {/* Minimal top strip */}
      <header className="relative z-10 flex items-center justify-between gap-6 px-6 md:px-12 py-6">
        <div className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Meridian Tycoon
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleZipDownload('/meridian-tycoon-netlify.zip', 'meridian-tycoon-netlify.zip')}
            className="flex items-center gap-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-[#D99B26]/40 px-3 py-2 text-xs font-medium text-[#E5B24C] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading === 'meridian-tycoon-netlify.zip' ? 'Saving...' : 'Netlify ZIP'}</span>
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleZipDownload('/meridian-tycoon.zip', 'meridian-tycoon.zip')}
            className="hidden sm:flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/12 px-3 py-2 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-slate-300" />
            <span>{downloading === 'meridian-tycoon.zip' ? 'Saving...' : 'Source ZIP'}</span>
          </button>
          <div className="flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 p-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === 'en' ? 'bg-[#D99B26] text-[#0B0F15]' : 'text-slate-300 hover:text-white'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('ru')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === 'ru' ? 'bg-[#D99B26] text-[#0B0F15]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Roman Urdu
            </button>
          </div>
        </div>
      </header>

      {/* Main focal hero layout */}
      <main className="relative z-10 flex-1 flex items-center px-6 md:px-12 py-8">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left editorial headline */}
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-medium text-[#E5B24C] tracking-wide">
              {language === 'ru'
                ? 'City Building · Supply Chain · Stock Market · IPO'
                : 'City Building · Supply Chain · Stock Exchange · IPO'}
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.05]"
              style={{ textWrap: 'balance' }}
            >
              {language === 'ru'
                ? 'Apna Business Empire Khara Karein.'
                : 'Build the Next Great Holding Empire.'}
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              {language === 'ru'
                ? 'Char districts mein 24 plots par factories, cafés, cloud campuses aur towers banayein. Supply synergies jorein, economy cycles ka samna karein, rival stocks trade karein aur apna IPO launch karein.'
                : 'Develop 24 plots across four economic districts, link supply chain synergies, navigate inflation and recession cycles, trade rival corporations, hire C-suite executives, and take your company public.'}
            </p>

            {/* Clean unboxed feature metrics */}
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-2 text-sm text-slate-300">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#D99B26]" />
                <span>{language === 'ru' ? '6 Industries · 5 Tiers' : '6 Industries · 5 Building Tiers'}</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#10B981]" />
                <span>{language === 'ru' ? 'Live Stock Market & IPO' : 'Live Stock Exchange & IPO'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-sky-400" />
                <span>{language === 'ru' ? 'Layered SVG Brand Studio' : 'Layered SVG Brand Studio'}</span>
              </div>
            </div>
          </div>

          {/* Right crisp launch panel */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              className="rounded-xl bg-[#121821]/92 backdrop-blur-md border border-white/10 p-6 sm:p-7 space-y-5 shadow-2xl"
            >
              <div>
                <h2 className="font-display text-xl font-semibold text-white">
                  {language === 'ru' ? 'Company Setup' : 'Incorporate Holding Group'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {language === 'ru'
                    ? 'Progress auto-save hoti hai. Target Net Worth: $1.5M.'
                    : 'Auto-saves locally in your browser. Victory milestone: $1.5M Net Worth.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="company-name" className="block text-xs font-medium text-slate-300">
                  {language === 'ru' ? 'Company Ka Naam' : 'Holding Company Name'}
                </label>
                <input
                  id="company-name"
                  type="text"
                  maxLength={24}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Meridian Group"
                  className="w-full rounded-lg bg-[#0B0F15] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#D99B26] focus:ring-1 focus:ring-[#D99B26]"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-300">
                  {language === 'ru' ? 'Capital Mode Chunein' : 'Starting Capital Profile'}
                </span>
                <div className="space-y-2">
                  {(['bootstrapped', 'venture', 'mogul'] as Difficulty[]).map((diff) => {
                    const p = DIFFICULTY_PRESETS[diff];
                    const active = difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDifficulty(diff)}
                        className={`w-full text-left rounded-lg px-3.5 py-2.5 border transition-colors ${
                          active
                            ? 'bg-[#D99B26]/12 border-[#D99B26]/70 text-white'
                            : 'bg-[#0B0F15]/60 border-white/8 text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{language === 'ru' ? p.labelRu : p.label}</span>
                          <span className="font-mono text-xs tabular-nums text-[#E5B24C]">
                            {formatCurrency(p.cash, true)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{language === 'ru' ? p.descRu : p.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1 space-y-2.5">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15] font-semibold text-sm px-5 py-3 transition-colors whitespace-nowrap"
                >
                  <span>{t(language, 'startEmpire')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {hasSave && savedSummary && (
                  <button
                    type="button"
                    onClick={onContinue}
                    className="w-full flex items-center justify-between rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-slate-200 text-sm px-4 py-2.5 transition-colors"
                  >
                    <span className="font-medium whitespace-nowrap">{t(language, 'continueEmpire')}</span>
                    <span className="font-mono text-xs tabular-nums text-slate-400 truncate ml-3">
                      {savedSummary.companyName} · D{savedSummary.day} · {formatCurrency(savedSummary.netWorth, true)}
                    </span>
                  </button>
                )}
              </div>

              {savedSummary && savedSummary.legacyLevel > 0 && (
                <div className="text-xs text-[#E5B24C] pt-1 border-t border-white/8">
                  Legacy Level {savedSummary.legacyLevel} · +{savedSummary.legacyLevel * 15}% permanent revenue bonus
                </div>
              )}
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
