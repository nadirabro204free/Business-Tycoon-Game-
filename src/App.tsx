import {
  Building2,
  Cpu,
  Landmark,
  Layers,
  Pause,
  Play,
  RotateCcw,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandStudio } from './components/BrandStudio';
import { CityMap } from './components/CityMap';
import { EventModal } from './components/EventModal';
import { FinancePanel } from './components/FinancePanel';
import { GrowthPanel } from './components/GrowthPanel';
import { MarketsPanel } from './components/MarketsPanel';
import { PlotInspector } from './components/PlotInspector';
import { TitleScreen } from './components/TitleScreen';
import { BUSINESS_MAP, EXECUTIVES, TECH_UPGRADES } from './data/gameData';
import {
  IPO_NET_WORTH_REQ,
  VICTORY_NET_WORTH,
  applyEventChoice,
  computeFinancialSummary,
  computeLoanRate,
  computeSynergyLinks,
  createNewGame,
  getUpgradeCost,
  loadSavedGame,
  recomputeAllPlots,
  saveGame,
  stepOneDay,
} from './engine/simulation';
import {
  ActiveTab,
  BrandLogoState,
  BuildingInstance,
  BusinessTypeId,
  Difficulty,
  FloatingPop,
  GameState,
  Language,
  ToastNotice,
} from './types/game';
import { sound } from './utils/audio';
import { renderEffectiveBrandSvg } from './utils/brandSvg';
import { formatCalendarDate, formatCurrency, formatSignedCurrency } from './utils/format';
import { t } from './utils/i18n';

export default function App() {
  const initialSave = useMemo(() => loadSavedGame(), []);
  const [game, setGame] = useState<GameState>(() => {
    if (initialSave) return { ...initialSave, screen: 'TITLE', speed: 0 };
    return { ...createNewGame('Meridian Group', 'venture', 'en', 0), screen: 'TITLE', speed: 0 };
  });
  const [hasSave, setHasSave] = useState<boolean>(Boolean(initialSave));
  const [activeTab, setActiveTab] = useState<ActiveTab>('city');
  const [selectedPlotId, setSelectedPlotId] = useState<number | null>(7); // starter cafe plot
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const popSeq = useRef(1);
  const toastSeq = useRef(1);

  const pushToast = useCallback((title: string, tone: ToastNotice['tone'] = 'info', detail?: string) => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev.slice(-2), { id, title, tone, detail }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  // Keep audio muted flag synced
  useEffect(() => {
    sound.setMuted(game.muted);
  }, [game.muted]);

  // Persist automatically while playing
  useEffect(() => {
    if (game.screen === 'PLAYING' || game.screen === 'VICTORY') {
      saveGame(game);
      setHasSave(true);
    }
  }, [game]);

  // Core simulation loop
  useEffect(() => {
    if (game.screen !== 'PLAYING' || game.speed === 0 || game.pendingEvent) return;
    const msPerDay = game.speed === 4 ? 750 : game.speed === 2 ? 1500 : 2800;
    const timer = window.setInterval(() => {
      setGame((prev) => {
        if (prev.screen !== 'PLAYING' || prev.speed === 0 || prev.pendingEvent) return prev;
        const result = stepOneDay(prev);
        if (result.pops.length > 0 && activeTab === 'city') {
          const newPops: FloatingPop[] = result.pops.slice(0, 6).map((p) => ({
            id: popSeq.current++,
            plotId: p.plotId,
            text: formatSignedCurrency(p.amount, true),
            positive: p.amount >= 0,
          }));
          setPops((curr) => [...curr.slice(-8), ...newPops]);
          window.setTimeout(() => {
            setPops((curr) => curr.filter((x) => !newPops.some((n) => n.id === x.id)));
          }, 1850);
        }
        if (result.milestoneUnlocked) {
          sound.milestone();
          pushToast(`Milestone: ${result.milestoneUnlocked}`, 'success');
        }
        if (result.eventTriggered) {
          sound.alert();
        }
        if (result.victoryNow) {
          sound.ipoBell();
        }
        if (result.bankruptNow) {
          sound.error();
        }
        return result.nextState;
      });
    }, msPerDay);

    return () => window.clearInterval(timer);
  }, [game.screen, game.speed, game.pendingEvent, activeTab, pushToast]);

  // Keyboard shortcuts
  useEffect(() => {
    if (game.screen !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setGame((prev) => ({ ...prev, speed: prev.speed === 0 ? 1 : 0 }));
      } else if (e.key === '1') setActiveTab('city');
      else if (e.key === '2') setActiveTab('markets');
      else if (e.key === '3') setActiveTab('finance');
      else if (e.key === '4') setActiveTab('growth');
      else if (e.key === '5') setActiveTab('brand');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game.screen]);

  const summary = useMemo(() => computeFinancialSummary(game), [game]);
  const synergyLinks = useMemo(() => computeSynergyLinks(game.plots, game), [game.plots, game.unlockedTech, game.hiredExecs]);
  const brandCompactSvg = useMemo(() => renderEffectiveBrandSvg(game.brand, true), [game.brand]);
  const dateInfo = useMemo(() => formatCalendarDate(game.day), [game.day]);
  const selectedPlot = selectedPlotId !== null ? game.plots[selectedPlotId] ?? null : null;

  // Handlers
  const handleStartNew = (companyName: string, difficulty: Difficulty) => {
    sound.build();
    const fresh = createNewGame(companyName, difficulty, game.language, game.legacyLevel);
    setGame(fresh);
    setActiveTab('city');
    setSelectedPlotId(7);
    setPops([]);
    saveGame(fresh);
    setHasSave(true);
    pushToast(
      fresh.language === 'ru'
        ? `${fresh.companyName} shuru ho gayi!`
        : `${fresh.companyName} incorporated`,
      'success'
    );
  };

  const handleContinue = () => {
    const saved = loadSavedGame();
    if (!saved) return;
    sound.click();
    setGame({ ...saved, screen: 'PLAYING', speed: 1 });
    setActiveTab('city');
  };

  const handleBuyLand = (plotId: number) => {
    setGame((prev) => {
      const plot = prev.plots[plotId];
      if (!plot || plot.owned || prev.cash < plot.landCost) {
        sound.error();
        return prev;
      }
      sound.build();
      const next = recomputeAllPlots({
        ...prev,
        cash: prev.cash - plot.landCost,
        plots: prev.plots.map((p) => (p.id === plotId ? { ...p, owned: true } : p)),
      });
      return next;
    });
    pushToast(game.language === 'ru' ? 'Zameen khareed li gayi!' : 'Land parcel acquired', 'success');
  };

  const handleConstruct = (plotId: number, type: BusinessTypeId) => {
    const def = BUSINESS_MAP[type];
    setGame((prev) => {
      const plot = prev.plots[plotId];
      if (!plot || !plot.owned || plot.building || prev.cash < def.buildCost) {
        sound.error();
        return prev;
      }
      sound.build();
      const buildDays = prev.unlockedTech.includes('auto_build') ? Math.max(1, Math.ceil(def.buildDays / 2)) : def.buildDays;
      const newBld: BuildingInstance = {
        id: `bld-${plotId}-${prev.day}`,
        type,
        tier: 1,
        constructionDaysLeft: buildDays,
        totalConstructionDays: buildDays,
        priceMultiplier: 1.0,
        staffingLevel: 1.0,
        marketingLevel: 0,
        qualityLevel: 0,
        hasManager: false,
        managerCost: Math.round(def.buildCost * 0.48),
        managerSalary: Math.round(def.baseWages * 0.34),
        totalInvested: def.buildCost,
        lifetimeProfit: 0,
        lastRevenue: 0,
        lastOpex: 0,
        lastWages: 0,
        lastNetProfit: 0,
        lastDemandPct: 100,
        lastSynergyPct: 0,
        lastDistrictPct: 0,
        efficiencyAlert: null,
      };
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash - def.buildCost,
        stats: { ...prev.stats, buildingsBuilt: prev.stats.buildingsBuilt + 1 },
        plots: prev.plots.map((p) => (p.id === plotId ? { ...p, building: newBld } : p)),
      });
    });
    pushToast(`${def.name} construction started`, 'info');
  };

  const handleUpdateBuilding = (plotId: number, patch: Partial<BuildingInstance>) => {
    setGame((prev) => {
      const plot = prev.plots[plotId];
      if (!plot?.building) return prev;
      const b = plot.building;
      let extraCost = 0;
      if (typeof patch.marketingLevel === 'number' && patch.marketingLevel > b.marketingLevel) {
        extraCost += 6500 + b.tier * 4500;
      }
      if (typeof patch.qualityLevel === 'number' && patch.qualityLevel > b.qualityLevel) {
        extraCost += 7500 + b.tier * 5000;
      }
      if (extraCost > 0 && prev.cash < extraCost) {
        sound.error();
        return prev;
      }
      if (extraCost > 0) sound.coin();
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash - extraCost,
        plots: prev.plots.map((p) =>
          p.id === plotId && p.building
            ? {
                ...p,
                building: {
                  ...p.building,
                  ...patch,
                  totalInvested: p.building.totalInvested + extraCost,
                },
              }
            : p
        ),
      });
    });
  };

  const handleUpgrade = (plotId: number) => {
    setGame((prev) => {
      const plot = prev.plots[plotId];
      if (!plot?.building || plot.building.tier >= 5 || plot.building.constructionDaysLeft > 0) return prev;
      const cost = getUpgradeCost(plot.building);
      if (prev.cash < cost) {
        sound.error();
        return prev;
      }
      sound.upgrade();
      const buildDays = prev.unlockedTech.includes('auto_build') ? 1 : 2;
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash - cost,
        stats: { ...prev.stats, upgradesDone: prev.stats.upgradesDone + 1 },
        plots: prev.plots.map((p) =>
          p.id === plotId && p.building
            ? {
                ...p,
                building: {
                  ...p.building,
                  tier: p.building.tier + 1,
                  constructionDaysLeft: buildDays,
                  totalConstructionDays: buildDays,
                  totalInvested: p.building.totalInvested + cost,
                },
              }
            : p
        ),
      });
    });
    pushToast(game.language === 'ru' ? 'Tier upgrade shuru!' : 'Tier upgrade initiated', 'success');
  };

  const handleHireManager = (plotId: number) => {
    setGame((prev) => {
      const plot = prev.plots[plotId];
      if (!plot?.building || plot.building.hasManager || prev.cash < plot.building.managerCost) {
        sound.error();
        return prev;
      }
      sound.coin();
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash - plot.building.managerCost,
        plots: prev.plots.map((p) =>
          p.id === plotId && p.building ? { ...p, building: { ...p.building, hasManager: true } } : p
        ),
      });
    });
    pushToast('Site manager assigned (+12% output)', 'success');
  };

  const handleDemolish = (plotId: number) => {
    setGame((prev) => {
      const plot = prev.plots[plotId];
      if (!plot?.building) return prev;
      const refund = Math.round(plot.building.totalInvested * 0.65);
      sound.trade();
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash + refund,
        plots: prev.plots.map((p) => (p.id === plotId ? { ...p, building: null } : p)),
      });
    });
    pushToast('Property liquidated', 'info');
  };

  const handleTradeStock = (stockId: string, side: 'buy' | 'sell', shares: number) => {
    setGame((prev) => {
      const idx = prev.stocks.findIndex((s) => s.id === stockId);
      if (idx === -1) return prev;
      const st = prev.stocks[idx];
      if (st.category === 'player') return prev;
      const qty = Math.max(1, Math.floor(shares));
      const cost = qty * st.price;
      if (side === 'buy') {
        if (prev.cash < cost) {
          sound.error();
          return prev;
        }
        const totalShares = st.sharesOwned + qty;
        const avgCost = (st.sharesOwned * st.avgCost + cost) / totalShares;
        sound.trade();
        const nextStocks = prev.stocks.map((item, i) =>
          i === idx ? { ...item, sharesOwned: totalShares, avgCost: Number(avgCost.toFixed(2)) } : item
        );
        pushToast(`Bought ${qty} ${st.symbol} @ $${st.price.toFixed(2)}`, 'success');
        return {
          ...prev,
          cash: Math.round(prev.cash - cost),
          stocks: nextStocks,
          stats: { ...prev.stats, tradesMade: prev.stats.tradesMade + 1 },
        };
      } else {
        const sellQty = Math.min(qty, st.sharesOwned);
        if (sellQty <= 0) return prev;
        sound.coin();
        const proceeds = sellQty * st.price;
        const nextStocks = prev.stocks.map((item, i) =>
          i === idx ? { ...item, sharesOwned: item.sharesOwned - sellQty, avgCost: item.sharesOwned - sellQty === 0 ? 0 : item.avgCost } : item
        );
        pushToast(`Sold ${sellQty} ${st.symbol} (+${formatCurrency(proceeds, true)})`, 'info');
        return {
          ...prev,
          cash: Math.round(prev.cash + proceeds),
          stocks: nextStocks,
          stats: { ...prev.stats, tradesMade: prev.stats.tradesMade + 1 },
        };
      }
    });
  };

  const handleLaunchIpo = () => {
    setGame((prev) => {
      const sum = computeFinancialSummary(prev);
      if (prev.ipoLaunched || sum.netWorth < IPO_NET_WORTH_REQ) return prev;
      const proceeds = Math.round(sum.netWorth * 0.28);
      const startPrice = Number(Math.max(20, sum.netWorth / 2000).toFixed(2));
      sound.ipoBell();
      const playerListing = {
        id: 'player_ipo',
        symbol: prev.ticker,
        name: prev.companyName,
        category: 'player' as const,
        description: 'Your publicly listed holding company.',
        descriptionRu: 'Aap ki public listed holding company.',
        price: startPrice,
        prevPrice: startPrice,
        basePrice: startPrice,
        volatility: 0.02,
        dividendYield: prev.dividendRatePct,
        sharesOwned: 0,
        avgCost: startPrice,
        totalShares: 2000,
        history: Array(20).fill(startPrice),
        color: '#D99B26',
      };
      pushToast(`${prev.ticker} IPO launched! (+${formatCurrency(proceeds, true)})`, 'success');
      return {
        ...prev,
        cash: prev.cash + proceeds,
        ipoLaunched: true,
        ipoPrice: startPrice,
        ipoEquitySoldPct: 25,
        stocks: [playerListing, ...prev.stocks],
        newsFeed: [
          {
            day: prev.day,
            text: `Opening bell! ${prev.companyName} (${prev.ticker}) raised ${formatCurrency(proceeds, true)} in its IPO.`,
            textRu: `Opening bell! ${prev.companyName} ne IPO se ${formatCurrency(proceeds, true)} raise kar liye.`,
            tone: 'good' as const,
          },
          ...prev.newsFeed,
        ].slice(0, 18),
      };
    });
  };

  const handleBuybackEquity = () => {
    setGame((prev) => {
      const sum = computeFinancialSummary(prev);
      const cost = Math.round(sum.netWorth * 0.06);
      if (!prev.ipoLaunched || prev.ipoEquitySoldPct <= 0 || prev.cash < cost) return prev;
      sound.trade();
      return {
        ...prev,
        cash: prev.cash - cost,
        ipoEquitySoldPct: Math.max(0, prev.ipoEquitySoldPct - 5),
      };
    });
    pushToast('Bought back 5% public equity', 'success');
  };

  const handleIssueLoan = (amount: number, termDays: number, fixed: boolean) => {
    setGame((prev) => {
      const rate = computeLoanRate(prev, fixed ? 2.4 : 1.5);
      const totalInterestEst = amount * (rate / 100) * (termDays / 360);
      const dailyPayment = (amount + totalInterestEst) / termDays;
      sound.coin();
      return {
        ...prev,
        cash: prev.cash + amount,
        loans: [
          ...prev.loans,
          {
            id: `loan-${prev.day}-${prev.loans.length}`,
            label: fixed ? 'Fixed Term Note' : 'Variable Growth Line',
            principal: amount,
            remaining: amount,
            annualRate: rate,
            termDays,
            daysRemaining: termDays,
            fixed,
            dailyPayment,
          },
        ],
      };
    });
    pushToast(`Loan disbursed: +${formatCurrency(amount, true)}`, 'info');
  };

  const handleRepayLoan = (loanId: string) => {
    setGame((prev) => {
      const loan = prev.loans.find((l) => l.id === loanId);
      if (!loan || prev.cash < loan.remaining) return prev;
      sound.trade();
      return {
        ...prev,
        cash: Math.round(prev.cash - loan.remaining),
        loans: prev.loans.filter((l) => l.id !== loanId),
      };
    });
    pushToast('Loan repaid in full', 'success');
  };

  const handleTransferReserve = (direction: 'deposit' | 'withdraw', amount: number) => {
    setGame((prev) => {
      if (direction === 'deposit' && prev.cash >= amount) {
        sound.click();
        return { ...prev, cash: prev.cash - amount, treasuryReserve: prev.treasuryReserve + amount };
      }
      if (direction === 'withdraw' && prev.treasuryReserve >= amount) {
        sound.click();
        return { ...prev, cash: prev.cash + amount, treasuryReserve: prev.treasuryReserve - amount };
      }
      return prev;
    });
  };

  const handleUnlockTech = (techId: string) => {
    setGame((prev) => {
      const tech = TECH_UPGRADES.find((u) => u.id === techId);
      if (!tech || prev.unlockedTech.includes(techId)) return prev;
      const effCost = Math.round(tech.cost * (prev.hiredExecs.includes('cto') ? 0.8 : 1.0));
      if (prev.cash < effCost) {
        sound.error();
        return prev;
      }
      sound.milestone();
      pushToast(`Researched: ${tech.name}`, 'success');
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash - effCost,
        unlockedTech: [...prev.unlockedTech, techId],
      });
    });
  };

  const handleToggleExec = (execId: string) => {
    setGame((prev) => {
      const exec = EXECUTIVES.find((e) => e.id === execId);
      if (!exec) return prev;
      const hired = prev.hiredExecs.includes(execId);
      if (hired) {
        sound.click();
        pushToast(`Released ${exec.name}`, 'info');
        return recomputeAllPlots({
          ...prev,
          hiredExecs: prev.hiredExecs.filter((id) => id !== execId),
        });
      }
      if (prev.cash < exec.hireCost) {
        sound.error();
        return prev;
      }
      sound.milestone();
      pushToast(`Appointed ${exec.name} (${exec.id.toUpperCase()})`, 'success');
      return recomputeAllPlots({
        ...prev,
        cash: prev.cash - exec.hireCost,
        hiredExecs: [...prev.hiredExecs, execId],
      });
    });
  };

  const handleEventChoice = (choiceId: string) => {
    setGame((prev) => {
      const res = applyEventChoice(prev, choiceId);
      sound.click();
      if (res.notice) pushToast(res.notice, 'info');
      return res.nextState;
    });
  };

  const handleApplyBrand = (brand: BrandLogoState) => {
    sound.milestone();
    setGame((prev) => ({
      ...prev,
      brand,
      companyName: brand.brandName.trim() || prev.companyName,
      ticker: brand.code.trim().toUpperCase() || prev.ticker,
    }));
    pushToast(
      game.language === 'ru'
        ? 'Naya SVG crest empire HQ par lag gaya!'
        : 'Custom layered crest mounted to HQ & header',
      'success'
    );
  };

  const handleLanguageChange = (lang: Language) => {
    sound.click();
    setGame((prev) => ({ ...prev, language: lang }));
  };

  const handleLegacyRestart = () => {
    sound.ipoBell();
    const nextLegacy = game.screen === 'VICTORY' ? game.legacyLevel + 1 : game.legacyLevel;
    const fresh = createNewGame(game.companyName, game.difficulty, game.language, nextLegacy);
    setGame(fresh);
    setActiveTab('city');
    setSelectedPlotId(7);
    saveGame(fresh);
  };

  // TITLE SCREEN
  if (game.screen === 'TITLE') {
    const saved = loadSavedGame();
    const savedSummary = saved
      ? {
          companyName: saved.companyName,
          day: saved.day,
          netWorth: computeFinancialSummary(saved).netWorth,
          legacyLevel: saved.legacyLevel,
        }
      : undefined;
    return (
      <TitleScreen
        language={game.language}
        onChangeLanguage={handleLanguageChange}
        hasSave={hasSave && Boolean(saved)}
        savedSummary={savedSummary}
        onStartNew={handleStartNew}
        onContinue={handleContinue}
      />
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'city', label: t(game.language, 'city'), icon: Building2 },
    { id: 'markets', label: t(game.language, 'markets'), icon: TrendingUp },
    { id: 'finance', label: t(game.language, 'finance'), icon: Landmark },
    { id: 'growth', label: t(game.language, 'growth'), icon: Cpu },
    { id: 'brand', label: t(game.language, 'brand'), icon: Layers },
  ];

  const macroTone =
    game.macro.phase === 'BOOM'
      ? 'text-emerald-400'
      : game.macro.phase === 'EXPANSION'
      ? 'text-sky-300'
      : game.macro.phase === 'STAGFLATION'
      ? 'text-amber-400'
      : 'text-rose-400';

  const latestNews = game.newsFeed[0];
  const victoryProgress = Math.min(100, Math.max(0, Math.round((summary.netWorth / VICTORY_NET_WORTH) * 100)));

  return (
    <div className="min-h-screen bg-[#0B0F15] text-[#F1F5F9] flex flex-col">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0D1219]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => setActiveTab('city')}
            className="flex items-center gap-2.5 text-left shrink-0 whitespace-nowrap"
          >
            <span
              className="w-7 h-6 rounded overflow-hidden shrink-0 border border-[#D99B26]/40"
              dangerouslySetInnerHTML={{ __html: brandCompactSvg }}
            />
            <span className="font-display text-base font-bold tracking-tight text-white">
              {game.companyName}
            </span>
          </button>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    sound.click();
                    setActiveTab(item.id);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#D99B26]/14 text-[#E5B24C]'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Primary Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleLanguageChange(game.language === 'en' ? 'ru' : 'en')}
              className="rounded-md bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors whitespace-nowrap shrink-0"
            >
              {game.language === 'en' ? 'Roman Urdu' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => setGame((p) => ({ ...p, muted: !p.muted }))}
              aria-label={game.muted ? 'Unmute sound' : 'Mute sound'}
              className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors shrink-0"
            >
              {game.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setGame((p) => ({ ...p, screen: 'TITLE', speed: 0 }))}
              aria-label="Return to title menu"
              className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto px-3 pb-2 border-t border-white/6 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#D99B26]/18 text-[#E5B24C]' : 'text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Secondary Executive Telemetry / Simulation Strip */}
      <div className="bg-[#0F151E] border-b border-white/6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs">
          {/* Financial Counters (unboxed clean tabular layout) */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <div>
              <span className="text-slate-400 mr-1.5">{t(game.language, 'cash')}</span>
              <span className={`font-mono font-semibold tabular-nums ${game.cash < 0 ? 'text-rose-400' : 'text-white'}`}>
                {formatCurrency(game.cash, true)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 mr-1.5">{t(game.language, 'netWorth')}</span>
              <span className="font-mono font-semibold tabular-nums text-[#E5B24C]">
                {formatCurrency(summary.netWorth, true)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 mr-1.5">{t(game.language, 'dailyNet')}</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  summary.dailyNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatSignedCurrency(summary.dailyNetProfit)}/d
              </span>
            </div>
            <div className="hidden sm:block">
              <span className="text-slate-400 mr-1.5">{t(game.language, 'macro')}</span>
              <span className={`font-mono font-medium ${macroTone}`}>{game.macro.phase}</span>
            </div>
            <div className="hidden xl:flex items-center gap-2 text-slate-400">
              <span>Goal</span>
              <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-[#D99B26] transition-all duration-300" style={{ width: `${victoryProgress}%` }} />
              </div>
              <span className="font-mono tabular-nums text-[11px]">{victoryProgress}%</span>
            </div>
          </div>

          {/* Time & Speed controls */}
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-slate-300 whitespace-nowrap">{dateInfo.label}</span>
            <div className="flex items-center gap-0.5 rounded-lg bg-[#0B0F15] border border-white/10 p-0.5">
              <button
                type="button"
                aria-label="Pause"
                onClick={() => setGame((p) => ({ ...p, speed: 0 }))}
                className={`p-1 rounded transition-colors ${
                  game.speed === 0 ? 'bg-[#D99B26] text-[#0B0F15]' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              {([1, 2, 4] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setGame((p) => ({ ...p, speed: spd }))}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    game.speed === spd ? 'bg-[#D99B26] text-[#0B0F15]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {spd === 1 ? <Play className="w-3 h-3 inline -mt-0.5 mr-0.5" /> : null}
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Active Macro Headline / Event Strip */}
        {(latestNews || game.activeBuffs.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3.5 py-2 rounded-lg bg-[#121821] border border-white/6 text-slate-300">
            <div className="truncate max-w-3xl">
              <span className="font-mono text-[#E5B24C] mr-2">D{latestNews?.day ?? game.day}</span>
              <span>{game.language === 'ru' ? latestNews?.textRu : latestNews?.text}</span>
            </div>
            {game.activeBuffs.length > 0 && (
              <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                {game.activeBuffs.slice(0, 2).map((b) => (
                  <span key={b.id} className="text-sky-300">
                    {game.language === 'ru' ? b.labelRu : b.label} ({b.daysLeft}d)
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'city' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[540px]">
            <div className="lg:col-span-8 flex flex-col">
              <CityMap
                state={game}
                selectedPlotId={selectedPlotId}
                onSelectPlot={(id) => {
                  sound.click();
                  setSelectedPlotId(id);
                }}
                synergyLinks={synergyLinks}
                pops={pops}
              />
            </div>
            <div className="lg:col-span-4 flex flex-col">
              <PlotInspector
                state={game}
                plot={selectedPlot}
                onBuyLand={handleBuyLand}
                onConstruct={handleConstruct}
                onUpdateBuilding={handleUpdateBuilding}
                onUpgrade={handleUpgrade}
                onHireManager={handleHireManager}
                onDemolish={handleDemolish}
              />
            </div>
          </div>
        )}

        {activeTab === 'markets' && (
          <MarketsPanel
            state={game}
            summary={summary}
            onTradeStock={handleTradeStock}
            onLaunchIpo={handleLaunchIpo}
            onBuybackEquity={handleBuybackEquity}
            onSetDividendRate={(rate) => setGame((p) => ({ ...p, dividendRatePct: rate }))}
          />
        )}

        {activeTab === 'finance' && (
          <FinancePanel
            state={game}
            summary={summary}
            onIssueLoan={handleIssueLoan}
            onRepayLoan={handleRepayLoan}
            onTransferReserve={handleTransferReserve}
          />
        )}

        {activeTab === 'growth' && (
          <GrowthPanel state={game} onUnlockTech={handleUnlockTech} onToggleExec={handleToggleExec} />
        )}

        {activeTab === 'brand' && <BrandStudio state={game} onApplyBrand={handleApplyBrand} />}
      </main>

      {/* Executive Event Dilemma Modal */}
      {game.pendingEvent && game.screen === 'PLAYING' && (
        <EventModal
          event={game.pendingEvent}
          language={game.language}
          cash={game.cash}
          onChoose={handleEventChoice}
        />
      )}

      {/* Victory Modal */}
      {game.screen === 'VICTORY' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#121821] border border-[#D99B26]/60 p-7 text-center space-y-4 shadow-2xl animate-panel-enter">
            <Trophy className="w-12 h-12 text-[#D99B26] mx-auto" />
            <h2 className="font-display text-3xl font-bold text-white">{t(game.language, 'victory')}</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {game.language === 'ru'
                ? `Mubarak ho! ${game.companyName} ne $1.5M Net Worth ka maqam haasil kar liya hai.`
                : `${game.companyName} surpassed $1.5M Net Worth and commands Harbor City. Restarting grants a permanent +15% Legacy revenue multiplier.`}
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-white/8 text-xs font-mono tabular-nums">
              <div>
                <div className="text-slate-400">Net Worth</div>
                <div className="text-[#E5B24C] font-semibold mt-0.5">{formatCurrency(summary.netWorth, true)}</div>
              </div>
              <div>
                <div className="text-slate-400">Days</div>
                <div className="text-white font-semibold mt-0.5">{game.day}</div>
              </div>
              <div>
                <div className="text-slate-400">Sites</div>
                <div className="text-emerald-400 font-semibold mt-0.5">{game.stats.buildingsBuilt}</div>
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleLegacyRestart}
                className="w-full rounded-lg bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15] font-semibold text-sm py-2.5 transition-colors"
              >
                {t(game.language, 'relaunchLegacy')}
              </button>
              <button
                type="button"
                onClick={() => setGame((p) => ({ ...p, screen: 'PLAYING', victoryDismissed: true, speed: 1 }))}
                className="w-full rounded-lg bg-white/8 hover:bg-white/12 text-white font-medium text-sm py-2.5 transition-colors"
              >
                {t(game.language, 'keepPlaying')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bankruptcy Modal */}
      {game.screen === 'BANKRUPT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#121821] border border-rose-500/50 p-7 text-center space-y-4 shadow-2xl animate-panel-enter">
            <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-white">{t(game.language, 'bankrupt')}</h2>
            <p className="text-sm text-slate-300">
              {game.language === 'ru'
                ? 'Company lagatar qarze aur loss mein chali gayi. Naye strategy ke saath dobara koshish karein.'
                : 'Sustained debt and negative cash depleted your credit lines. Rebuild with tighter cash reserves.'}
            </p>
            <button
              type="button"
              onClick={handleLegacyRestart}
              className="w-full rounded-lg bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15] font-semibold text-sm py-2.5 transition-colors"
            >
              {t(game.language, 'newGame')}
            </button>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`rounded-lg px-4 py-2.5 text-xs font-medium shadow-xl border backdrop-blur-md animate-panel-enter ${
              toast.tone === 'success'
                ? 'bg-[#0F241D]/95 border-emerald-500/40 text-emerald-200'
                : toast.tone === 'danger'
                ? 'bg-[#281217]/95 border-rose-500/40 text-rose-200'
                : toast.tone === 'warning'
                ? 'bg-[#261D0D]/95 border-amber-500/40 text-amber-200'
                : 'bg-[#121821]/95 border-white/15 text-slate-100'
            }`}
          >
            {toast.title}
          </div>
        ))}
      </div>
    </div>
  );
}
