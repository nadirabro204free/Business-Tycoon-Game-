import {
  BUSINESS_MAP,
  DIFFICULTY_PRESETS,
  DISTRICTS,
  EXECUTIVES,
  GRID_COLS,
  GRID_ROWS,
  MARKET_EVENTS,
  MILESTONES,
  createDefaultBrand,
  createInitialPlots,
  createInitialStocks,
} from '../data/gameData';
import {
  ActiveEvent,
  BuildingInstance,
  BusinessTypeId,
  Difficulty,
  FinancialSummary,
  GameState,
  Language,
  MacroPhase,
  PlotState,
  SynergyLink,
} from '../types/game';
import { clamp } from '../utils/format';

export const SAVE_KEY = 'meridian_tycoon_save_v1';
export const VICTORY_NET_WORTH = 1_500_000;
export const IPO_NET_WORTH_REQ = 250_000;

export function createNewGame(
  companyName: string,
  difficulty: Difficulty,
  language: Language,
  legacyLevel = 0
): GameState {
  const cleanName = companyName.trim() || 'Meridian Group';
  const ticker = cleanName
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(3, 'X');
  const preset = DIFFICULTY_PRESETS[difficulty];
  const plots = createInitialPlots();
  const initialCash = Math.round(preset.cash * (1 + legacyLevel * 0.2));

  const state: GameState = {
    version: 1,
    screen: 'PLAYING',
    language,
    difficulty,
    companyName: cleanName,
    ticker,
    day: 1,
    dayProgress: 0,
    speed: 1,
    muted: false,
    cash: initialCash,
    treasuryReserve: 0,
    lifetimeRevenue: 0,
    lifetimeProfit: 0,
    ipoLaunched: false,
    ipoPrice: 0,
    ipoEquitySoldPct: 0,
    dividendRatePct: 2.0,
    legacyLevel,
    plots,
    macro: {
      phase: 'EXPANSION',
      daysInPhase: 0,
      phaseDuration: 55,
      interestRate: 5.2,
      inflationRate: 2.6,
      consumerConfidence: 1.04,
      sectorMultipliers: {
        cafe: 1.05,
        logistics: 1.0,
        apparel: 1.02,
        foundry: 1.0,
        cloud: 1.08,
        tower: 1.02,
      },
      lastHeadline: 'Steady urban expansion lifts retail foot traffic across Harbor City.',
      lastHeadlineRu: 'Shehar mein steady growth se retail business aur foot traffic barh raha hai.',
    },
    stocks: createInitialStocks(),
    loans: [],
    unlockedTech: [],
    hiredExecs: [],
    achievedMilestones: [],
    activeBuffs: [],
    history: [
      {
        day: 1,
        cash: initialCash,
        netWorth: initialCash + 14000 + 28000,
        revenue: 0,
        profit: 0,
      },
    ],
    newsFeed: [
      {
        day: 1,
        text: `${cleanName} opened operations in Retail Plaza with an Artisan Roast Café.`,
        textRu: `${cleanName} ne Retail Plaza mein Artisan Roast Café ke saath aaghaz kiya.`,
        tone: 'good',
      },
    ],
    pendingEvent: null,
    eventCooldownDays: 14,
    brand: createDefaultBrand(cleanName, ticker),
    negativeCashDays: 0,
    victoryDismissed: false,
    stats: {
      buildingsBuilt: 1,
      upgradesDone: 0,
      tradesMade: 0,
      eventsResolved: 0,
    },
  };

  return recomputeAllPlots(state);
}

export function getNeighbors(plot: PlotState, plots: PlotState[]): PlotState[] {
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const res: PlotState[] = [];
  for (const [dc, dr] of dirs) {
    const nc = plot.col + dc;
    const nr = plot.row + dr;
    if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS) {
      res.push(plots[nr * GRID_COLS + nc]);
    }
  }
  return res;
}

export function computeSynergyLinks(plots: PlotState[], state?: Pick<GameState, 'unlockedTech' | 'hiredExecs'>): SynergyLink[] {
  const links: SynergyLink[] = [];
  const techAmp = state?.unlockedTech.includes('auto_supply') ? 1.4 : 1.0;
  const execAmp = state?.hiredExecs.includes('coo') ? 1.15 : 1.0;

  for (const plot of plots) {
    if (!plot.building || plot.building.constructionDaysLeft > 0) continue;
    const def = BUSINESS_MAP[plot.building.type];
    const neighbors = getNeighbors(plot, plots);
    for (const nb of neighbors) {
      if (!nb.building || nb.building.constructionDaysLeft > 0) continue;
      if (def.synergiesWith.includes(nb.building.type) && plot.id < nb.id) {
        const bonusPct = Math.round(def.synergyBonus * 100 * techAmp * execAmp);
        links.push({
          fromPlotId: plot.id,
          toPlotId: nb.id,
          fromType: plot.building.type,
          toType: nb.building.type,
          bonusPct,
        });
      }
    }
  }
  return links;
}

export function getUpgradeCost(b: BuildingInstance): number {
  const def = BUSINESS_MAP[b.type];
  return Math.round(def.buildCost * (0.9 + b.tier * 0.68));
}

export function getBuildingValuation(plot: PlotState): number {
  if (!plot.building) return plot.owned ? Math.round(plot.landCost * 0.9) : 0;
  const def = BUSINESS_MAP[plot.building.type];
  const appreciation = plot.building.type === 'tower' ? 1.25 : 1.0;
  const tierFactor = 1 + (plot.building.tier - 1) * 0.85;
  return Math.round((plot.landCost + def.buildCost * tierFactor * 0.82) * appreciation);
}

export function computeLoanRate(state: GameState, baseSpread = 2.4): number {
  const summary = computeFinancialSummary(state);
  const creditPenalty =
    summary.creditRating === 'AAA'
      ? -0.8
      : summary.creditRating === 'AA'
      ? -0.3
      : summary.creditRating === 'A'
      ? 0.2
      : summary.creditRating === 'BBB'
      ? 0.9
      : 1.8;
  const cfoDiscount = state.hiredExecs.includes('cfo') ? -1.5 : 0;
  const techDiscount = state.unlockedTech.includes('fin_credit') ? -1.8 : 0;
  return clamp(Number((state.macro.interestRate + baseSpread + creditPenalty + cfoDiscount + techDiscount).toFixed(2)), 2.2, 16.5);
}

export function calculatePlotMetrics(
  state: GameState,
  plot: PlotState,
  buildingOverride?: BuildingInstance
): {
  revenue: number;
  opex: number;
  wages: number;
  netProfit: number;
  demandPct: number;
  synergyPct: number;
  districtPct: number;
  alert: string | null;
} {
  const b = buildingOverride || plot.building;
  if (!b || b.constructionDaysLeft > 0) {
    return {
      revenue: 0,
      opex: 0,
      wages: 0,
      netProfit: 0,
      demandPct: 100,
      synergyPct: 0,
      districtPct: 0,
      alert: b && b.constructionDaysLeft > 0 ? 'Constructing' : null,
    };
  }

  const def = BUSINESS_MAP[b.type];
  const dist = DISTRICTS[plot.district];
  const isPreferredDistrict = dist.preferred.includes(b.type);

  // Tech & executive multipliers
  const hasAutoPos = state.unlockedTech.includes('auto_pos');
  const hasAutoSupply = state.unlockedTech.includes('auto_supply');
  const hasRobotics = state.unlockedTech.includes('auto_robotics');
  const hasLoyalty = state.unlockedTech.includes('brand_loyalty');
  const hasMedia = state.unlockedTech.includes('brand_media');
  const hasPricing = state.unlockedTech.includes('brand_pricing');
  const hasGlobal = state.unlockedTech.includes('brand_global');
  const hasCoo = state.hiredExecs.includes('coo');
  const hasCmo = state.hiredExecs.includes('cmo');
  const hasCto = state.hiredExecs.includes('cto');

  // Synergies from adjacent active plots
  const neighbors = getNeighbors(plot, state.plots);
  let synergyBoost = 0;
  const seenSynergyTypes = new Set<string>();
  for (const nb of neighbors) {
    if (nb.building && nb.building.constructionDaysLeft === 0 && def.synergiesWith.includes(nb.building.type)) {
      const mult = seenSynergyTypes.has(nb.building.type) ? 0.5 : 1.0;
      seenSynergyTypes.add(nb.building.type);
      synergyBoost += def.synergyBonus * mult;
    }
  }
  if (hasAutoSupply) synergyBoost *= 1.4;
  if (hasCoo) synergyBoost *= 1.15;

  // District bonus
  const districtRevBonus =
    isPreferredDistrict && (plot.district === 'downtown' || plot.district === 'tech' || plot.district === 'retail')
      ? plot.district === 'downtown'
        ? 0.12
        : 0.14
      : 0;
  const districtOpexDiscount = isPreferredDistrict && plot.district === 'harbor' ? 0.14 : 0;

  // Demand & Price elasticity
  const effElasticity = def.priceElasticity * (hasPricing ? 0.72 : 1.0);
  const priceDelta = b.priceMultiplier - 1.0;
  const priceDemandFactor = clamp(1 - priceDelta * effElasticity + b.qualityLevel * 0.06, 0.35, 1.45);
  const marketingBoost = b.marketingLevel * (hasCmo ? 0.14 : 0.1);
  const loyaltyBoost = hasLoyalty ? 0.1 : 0;
  const cmoDemandFloor = hasCmo ? 0.08 : 0;

  // Macro cycle impact
  const macroSector = state.macro.sectorMultipliers[b.type] ?? 1.0;
  const macroConfidence =
    1 + (state.macro.consumerConfidence - 1) * (1 - (1 - def.recessionSensitivity) * 0.5);
  const rawDemand = priceDemandFactor * (1 + marketingBoost + loyaltyBoost + cmoDemandFloor) * macroConfidence;
  const demandRatio = clamp(rawDemand, 0.38, 1.55);

  // Buffs
  let buffRevMult = 1.0;
  let buffOpexMult = 1.0;
  for (const buff of state.activeBuffs) {
    if (!buff.targetType || buff.targetType === b.type) {
      if (buff.revenueMult) buffRevMult *= buff.revenueMult;
      if (buff.opexMult) buffOpexMult *= buff.opexMult;
    }
  }

  // Tier scaling
  const tierRevScale = Math.pow(1.62, b.tier - 1);
  const tierOpexScale = Math.pow(1.42, b.tier - 1);
  const managerEff = b.hasManager ? 1.12 : 1.0;
  const staffThroughput = b.staffingLevel >= 1 ? 1 + (b.staffingLevel - 1) * 0.45 : 0.55 + b.staffingLevel * 0.45;
  const legacyMult = 1 + state.legacyLevel * 0.15;

  const techRevMult =
    (hasMedia && (b.type === 'cafe' || b.type === 'apparel' || b.type === 'cloud') ? 1.12 : 1.0) *
    (hasGlobal ? 1.2 : 1.0) *
    (hasCmo && (b.type === 'cafe' || b.type === 'apparel') ? 1.14 : 1.0) *
    (hasCto && (b.type === 'cloud' || b.type === 'foundry') ? 1.2 : 1.0);

  const revenue = Math.round(
    def.baseRevenue *
      tierRevScale *
      b.priceMultiplier *
      demandRatio *
      staffThroughput *
      (1 + synergyBoost) *
      (1 + districtRevBonus) *
      (1 + b.qualityLevel * 0.08) *
      managerEff *
      macroSector *
      techRevMult *
      buffRevMult *
      legacyMult
  );

  const inflationMult = 1 + (state.macro.inflationRate - 2.5) * 0.03;
  const opexReduction = (hasAutoPos ? 0.9 : 1.0) * (hasCoo ? 0.88 : 1.0) * (1 - districtOpexDiscount);
  const marketingCost = b.marketingLevel * (85 + b.tier * 55);
  const qualityCost = b.qualityLevel * (65 + b.tier * 45);
  const opex = Math.round(
    (def.baseOpex * tierOpexScale * inflationMult * opexReduction + marketingCost + qualityCost) * buffOpexMult
  );

  const wageReduction = hasRobotics ? 0.82 : 1.0;
  const wages = Math.round(
    def.baseWages * tierOpexScale * b.staffingLevel * wageReduction * inflationMult + (b.hasManager ? b.managerSalary : 0)
  );

  const netProfit = revenue - opex - wages;

  let alert: string | null = null;
  if (b.staffingLevel < 0.8 && !hasCoo) {
    alert = state.language === 'ru' ? 'Low Staff' : 'Low Staff';
  } else if (demandRatio < 0.65) {
    alert = state.language === 'ru' ? 'High Price' : 'Price Drag';
  } else if (netProfit < 0) {
    alert = state.language === 'ru' ? 'Loss' : 'Negative Net';
  }

  return {
    revenue,
    opex,
    wages,
    netProfit,
    demandPct: Math.round(demandRatio * 100),
    synergyPct: Math.round(synergyBoost * 100),
    districtPct: Math.round((districtRevBonus + districtOpexDiscount) * 100),
    alert,
  };
}

export function recomputeAllPlots(state: GameState): GameState {
  const updatedPlots = state.plots.map((plot) => {
    if (!plot.building) return plot;
    const m = calculatePlotMetrics(state, plot);
    return {
      ...plot,
      building: {
        ...plot.building,
        lastRevenue: m.revenue,
        lastOpex: m.opex,
        lastWages: m.wages,
        lastNetProfit: m.netProfit,
        lastDemandPct: m.demandPct,
        lastSynergyPct: m.synergyPct,
        lastDistrictPct: m.districtPct,
        efficiencyAlert: m.alert,
      },
    };
  });
  return { ...state, plots: updatedPlots };
}

export function computeFinancialSummary(state: GameState): FinancialSummary {
  let dailyRevenue = 0;
  let dailyOpex = 0;
  let dailyWages = 0;
  let buildingAssetValue = 0;

  for (const plot of state.plots) {
    buildingAssetValue += getBuildingValuation(plot);
    if (plot.building && plot.building.constructionDaysLeft === 0) {
      dailyRevenue += plot.building.lastRevenue;
      dailyOpex += plot.building.lastOpex;
      dailyWages += plot.building.lastWages;
    }
  }

  const dailyExecSalaries = state.hiredExecs.reduce((sum, id) => {
    const ex = EXECUTIVES.find((e) => e.id === id);
    return sum + (ex?.dailySalary || 0);
  }, 0);

  const totalDebt = state.loans.reduce((sum, l) => sum + l.remaining, 0);
  const dailyLoanInterest = state.loans.reduce((sum, l) => sum + (l.remaining * (l.annualRate / 100)) / 360, 0);

  const treasuryRate =
    Math.max(1.5, state.macro.interestRate - 0.8) +
    (state.unlockedTech.includes('fin_treasury') ? 2.0 : 0) +
    (state.hiredExecs.includes('cfo') ? 1.5 : 0);
  const dailyTreasuryYield = (state.treasuryReserve * (treasuryRate / 100)) / 360;

  const divMult = state.unlockedTech.includes('fin_algo') ? 1.5 : 1.0;
  let portfolioValue = 0;
  let dailyDividends = 0;
  for (const st of state.stocks) {
    if (st.category === 'player') continue;
    const val = st.sharesOwned * st.price;
    portfolioValue += val;
    dailyDividends += (val * (st.dividendYield / 100) * divMult) / 360;
  }

  const preTax =
    dailyRevenue - dailyOpex - dailyWages - dailyExecSalaries - dailyLoanInterest + dailyTreasuryYield + dailyDividends;
  const baseTaxRate = 0.2;
  const taxRate = Math.max(
    0.06,
    baseTaxRate -
      (state.unlockedTech.includes('fin_tax') ? 0.06 : 0) -
      (state.hiredExecs.includes('cfo') ? 0.04 : 0)
  );
  const dailyTaxes = preTax > 0 ? preTax * taxRate : 0;
  const ipoDividendOut =
    state.ipoLaunched && state.ipoEquitySoldPct > 0
      ? (Math.max(0, preTax - dailyTaxes) * (state.dividendRatePct / 6) * (state.ipoEquitySoldPct / 100))
      : 0;
  const dailyNetProfit = Math.round(preTax - dailyTaxes - ipoDividendOut);

  const netWorth = Math.round(state.cash + state.treasuryReserve + buildingAssetValue + portfolioValue - totalDebt);

  const debtToEquity = netWorth > 0 ? totalDebt / Math.max(1, netWorth) : 2;
  const creditRating: FinancialSummary['creditRating'] =
    debtToEquity < 0.15 && state.cash > 40000
      ? 'AAA'
      : debtToEquity < 0.35
      ? 'AA'
      : debtToEquity < 0.65
      ? 'A'
      : debtToEquity < 1.0
      ? 'BBB'
      : debtToEquity < 1.4
      ? 'BB'
      : 'B';

  const rivalTotal = state.stocks
    .filter((s) => s.category === 'rival')
    .reduce((sum, s) => sum + s.price * s.totalShares, 0);
  const marketSharePct = Math.round((Math.max(1, netWorth) / (Math.max(1, netWorth) + rivalTotal)) * 1000) / 10;

  return {
    dailyRevenue: Math.round(dailyRevenue),
    dailyOpex: Math.round(dailyOpex),
    dailyWages: Math.round(dailyWages),
    dailyExecSalaries: Math.round(dailyExecSalaries),
    dailyLoanInterest: Math.round(dailyLoanInterest),
    dailyTreasuryYield: Math.round(dailyTreasuryYield),
    dailyDividends: Math.round(dailyDividends),
    dailyTaxes: Math.round(dailyTaxes + ipoDividendOut),
    dailyNetProfit,
    buildingAssetValue: Math.round(buildingAssetValue),
    portfolioValue: Math.round(portfolioValue),
    totalDebt: Math.round(totalDebt),
    netWorth,
    creditRating,
    marketSharePct,
  };
}

function advanceMacroPhase(state: GameState): GameState {
  const macro = { ...state.macro, daysInPhase: state.macro.daysInPhase + 1 };
  const news = [...state.newsFeed];

  if (macro.daysInPhase >= macro.phaseDuration) {
    macro.daysInPhase = 0;
    const roll = Math.random();
    let nextPhase: MacroPhase = 'EXPANSION';
    if (macro.phase === 'EXPANSION') nextPhase = roll < 0.55 ? 'BOOM' : 'STAGFLATION';
    else if (macro.phase === 'BOOM') nextPhase = roll < 0.6 ? 'STAGFLATION' : 'EXPANSION';
    else if (macro.phase === 'STAGFLATION') nextPhase = roll < 0.5 ? 'RECESSION' : 'EXPANSION';
    else nextPhase = 'EXPANSION';

    macro.phase = nextPhase;
    macro.phaseDuration = 40 + Math.floor(Math.random() * 25);

    if (nextPhase === 'BOOM') {
      macro.interestRate = 6.2;
      macro.inflationRate = 4.1;
      macro.consumerConfidence = 1.22;
      macro.sectorMultipliers = {
        cafe: 1.18,
        logistics: 1.15,
        apparel: 1.24,
        foundry: 1.22,
        cloud: 1.26,
        tower: 1.16,
      };
      macro.lastHeadline = 'Economic boom ignites demand across Tech, Retail, and Commercial Real Estate.';
      macro.lastHeadlineRu = 'Tezi ka daur! Tech, Retail aur Real Estate mein zabardast demand.';
      news.unshift({ day: state.day, text: macro.lastHeadline, textRu: macro.lastHeadlineRu, tone: 'good' });
    } else if (nextPhase === 'EXPANSION') {
      macro.interestRate = 4.8;
      macro.inflationRate = 2.5;
      macro.consumerConfidence = 1.06;
      macro.sectorMultipliers = {
        cafe: 1.06,
        logistics: 1.04,
        apparel: 1.05,
        foundry: 1.05,
        cloud: 1.1,
        tower: 1.04,
      };
      macro.lastHeadline = 'Broad expansion returns as borrowing conditions ease across Meridian.';
      macro.lastHeadlineRu = 'Economy wapas growth mode mein hai aur loan rates naram hue hain.';
      news.unshift({ day: state.day, text: macro.lastHeadline, textRu: macro.lastHeadlineRu, tone: 'good' });
    } else if (nextPhase === 'STAGFLATION') {
      macro.interestRate = 7.4;
      macro.inflationRate = 5.6;
      macro.consumerConfidence = 0.9;
      macro.sectorMultipliers = {
        cafe: 0.96,
        logistics: 0.95,
        apparel: 0.88,
        foundry: 0.92,
        cloud: 0.98,
        tower: 1.02,
      };
      macro.lastHeadline = 'Inflation lifts operating costs while central bank raises benchmark rates.';
      macro.lastHeadlineRu = 'Mehngai se kharchay barh gaye aur sood ki sherah oonchi ho gayi.';
      news.unshift({ day: state.day, text: macro.lastHeadline, textRu: macro.lastHeadlineRu, tone: 'warn' });
    } else {
      macro.interestRate = 3.6;
      macro.inflationRate = 1.8;
      macro.consumerConfidence = 0.78;
      macro.sectorMultipliers = {
        cafe: 0.88,
        logistics: 0.85,
        apparel: 0.76,
        foundry: 0.78,
        cloud: 0.92,
        tower: 0.95,
      };
      macro.lastHeadline = 'Recessionary pullback weighs on discretionary spending. Real estate holds firm.';
      macro.lastHeadlineRu = 'Mandi ka asar retail par zyada hai. Real Estate aur Gold ETF mazboot hain.';
      news.unshift({ day: state.day, text: macro.lastHeadline, textRu: macro.lastHeadlineRu, tone: 'warn' });
    }
  } else {
    // Subtle organic macro jitter
    macro.interestRate = clamp(Number((macro.interestRate + (Math.random() - 0.5) * 0.08).toFixed(2)), 2.5, 9.5);
    macro.consumerConfidence = clamp(Number((macro.consumerConfidence + (Math.random() - 0.5) * 0.01).toFixed(3)), 0.72, 1.3);
  }

  return { ...state, macro, newsFeed: news.slice(0, 18) };
}

function advanceStocks(state: GameState, playerNetWorth: number): GameState {
  const phaseBias =
    state.macro.phase === 'BOOM'
      ? 0.008
      : state.macro.phase === 'EXPANSION'
      ? 0.004
      : state.macro.phase === 'STAGFLATION'
      ? -0.002
      : -0.006;

  const updated = state.stocks.map((st) => {
    const prevPrice = st.price;
    let nextPrice = st.price;

    if (st.category === 'player') {
      const target = Math.max(12, playerNetWorth / 2000);
      const prestigeBonus = state.unlockedTech.includes('brand_global') ? 1.15 : 1.0;
      const desired = target * prestigeBonus * (1 + (Math.random() - 0.48) * 0.04);
      nextPrice = st.price * 0.78 + desired * 0.22;
    } else if (st.strategy === 'commodity') {
      const invBias = state.macro.phase === 'RECESSION' ? 0.009 : state.macro.phase === 'STAGFLATION' ? 0.006 : -0.001;
      const shock = (Math.random() - 0.48) * st.volatility;
      nextPrice = st.price * (1 + invBias + shock);
    } else if (st.strategy === 'conservative') {
      const shock = (Math.random() - 0.47) * st.volatility;
      nextPrice = st.price * (1 + phaseBias * 0.55 + shock);
    } else {
      const stratBoost = st.strategy === 'aggressive' ? 0.0022 : 0.0015;
      const shock = (Math.random() - 0.48) * st.volatility;
      nextPrice = st.price * (1 + phaseBias + stratBoost + shock);
    }

    nextPrice = Number(clamp(nextPrice, st.basePrice * 0.35, st.basePrice * 8.5).toFixed(2));
    const history = [...st.history.slice(-39), nextPrice];
    return {
      ...st,
      prevPrice,
      price: nextPrice,
      history,
      netWorth: st.category === 'rival' ? Math.round(nextPrice * st.totalShares) : st.netWorth,
    };
  });

  const playerStock = updated.find((s) => s.category === 'player');
  return {
    ...state,
    stocks: updated,
    ipoPrice: playerStock ? playerStock.price : state.ipoPrice,
  };
}

export interface DayStepResult {
  nextState: GameState;
  pops: { plotId: number; amount: number }[];
  milestoneUnlocked?: string;
  eventTriggered?: boolean;
  victoryNow?: boolean;
  bankruptNow?: boolean;
}

export function stepOneDay(state: GameState): DayStepResult {
  if (state.screen !== 'PLAYING') {
    return { nextState: state, pops: [] };
  }

  let s = { ...state, day: state.day + 1 };

  // Progress construction timers
  const constructionSpeed = s.unlockedTech.includes('auto_build') ? 2 : s.hiredExecs.includes('cto') ? 1.35 : 1;
  const constructedPlots: number[] = [];
  s.plots = s.plots.map((p) => {
    if (!p.building || p.building.constructionDaysLeft <= 0) return p;
    const rem = Math.max(0, p.building.constructionDaysLeft - constructionSpeed);
    if (rem === 0) constructedPlots.push(p.id);
    return { ...p, building: { ...p.building, constructionDaysLeft: rem } };
  });

  // Update active buffs
  s.activeBuffs = s.activeBuffs
    .map((b) => ({ ...b, daysLeft: b.daysLeft - 1 }))
    .filter((b) => b.daysLeft > 0);

  // Macro cycle
  s = advanceMacroPhase(s);

  // Recompute plot economics with latest macro & completed builds
  s = recomputeAllPlots(s);

  // Compute P&L
  const summary = computeFinancialSummary(s);

  // Update lifetime profit per building & gather pop markers
  const pops: { plotId: number; amount: number }[] = [];
  s.plots = s.plots.map((p) => {
    if (!p.building || p.building.constructionDaysLeft > 0) return p;
    if (Math.abs(p.building.lastNetProfit) >= 1) {
      pops.push({ plotId: p.id, amount: p.building.lastNetProfit });
    }
    return {
      ...p,
      building: {
        ...p.building,
        lifetimeProfit: p.building.lifetimeProfit + p.building.lastNetProfit,
      },
    };
  });

  // Apply cash changes + loan principal repayments
  let loanPrincipalPaid = 0;
  s.loans = s.loans
    .map((l) => {
      const interestToday = (l.remaining * (l.annualRate / 100)) / 360;
      const principalToday = Math.min(l.remaining, Math.max(0, l.dailyPayment - interestToday));
      loanPrincipalPaid += principalToday;
      return {
        ...l,
        remaining: Math.max(0, l.remaining - principalToday),
        daysRemaining: Math.max(0, l.daysRemaining - 1),
      };
    })
    .filter((l) => l.remaining > 1 && l.daysRemaining > 0);

  s.cash = Math.round(s.cash + summary.dailyNetProfit - loanPrincipalPaid);
  s.lifetimeRevenue += summary.dailyRevenue;
  s.lifetimeProfit += summary.dailyNetProfit;

  // Update stocks
  s = advanceStocks(s, summary.netWorth);

  // Record history every day (keep last 90 points)
  const freshSummary = computeFinancialSummary(s);
  s.history = [
    ...s.history.slice(-89),
    {
      day: s.day,
      cash: s.cash,
      netWorth: freshSummary.netWorth,
      revenue: freshSummary.dailyRevenue,
      profit: freshSummary.dailyNetProfit,
    },
  ];

  // News for completed construction
  if (constructedPlots.length > 0) {
    const newNews = [...s.newsFeed];
    for (const pid of constructedPlots) {
      const pl = s.plots[pid];
      if (pl?.building) {
        const def = BUSINESS_MAP[pl.building.type];
        newNews.unshift({
          day: s.day,
          text: `${def.tierNames[pl.building.tier - 1]} opened for operations!`,
          textRu: `${def.tierNames[pl.building.tier - 1]} shuru ho gaya hai!`,
          tone: 'good',
        });
      }
    }
    s.newsFeed = newNews.slice(0, 18);
  }

  // Check milestones
  let milestoneUnlocked: string | undefined;
  const activeCount = s.plots.filter((p) => p.building).length;
  const synergyCount = computeSynergyLinks(s.plots, s).length;
  const maxTier = Math.max(0, ...s.plots.map((p) => p.building?.tier || 0));

  for (const m of MILESTONES) {
    if (s.achievedMilestones.includes(m.id)) continue;
    let earned = false;
    if (m.id === 'first_build' && activeCount >= 3) earned = true;
    if (m.id === 'synergy_master' && synergyCount >= 3) earned = true;
    if (m.id === 'first_exec' && s.hiredExecs.length >= 1) earned = true;
    if (m.id === 'stock_investor' && freshSummary.portfolioValue >= 50000) earned = true;
    if (m.id === 'tier_three' && maxTier >= 3) earned = true;
    if (m.id === 'ipo_day' && s.ipoLaunched) earned = true;
    if (m.id === 'half_mil' && freshSummary.netWorth >= 500000) earned = true;
    if (m.id === 'tycoon_crown' && freshSummary.netWorth >= VICTORY_NET_WORTH) earned = true;

    if (earned) {
      s.achievedMilestones = [...s.achievedMilestones, m.id];
      s.cash += m.rewardCash;
      milestoneUnlocked = s.language === 'ru' ? m.titleRu : m.title;
      s.newsFeed = [
        {
          day: s.day,
          text: `Milestone achieved: ${m.title} (+$${m.rewardCash.toLocaleString()})`,
          textRu: `Kamyabi hasil hui: ${m.titleRu} (+$${m.rewardCash.toLocaleString()})`,
          tone: 'good' as const,
        },
        ...s.newsFeed,
      ].slice(0, 18);
      break;
    }
  }

  // Trigger market event dilemmas smoothly
  let eventTriggered = false;
  s.eventCooldownDays = Math.max(0, s.eventCooldownDays - 1);
  if (!s.pendingEvent && s.eventCooldownDays === 0 && s.day >= 12) {
    const roll = Math.random();
    if (roll < 0.28) {
      const ownedBuildings = s.plots.filter((p) => p.building && p.building.constructionDaysLeft === 0);
      let card = MARKET_EVENTS[Math.floor(Math.random() * MARKET_EVENTS.length)];
      if (card.id === 'buyout_offer' && ownedBuildings.length <= 1) {
        card = MARKET_EVENTS[0];
      }
      const ev: ActiveEvent = { card };
      if (card.id === 'buyout_offer' && ownedBuildings.length > 0) {
        const target = ownedBuildings[Math.floor(Math.random() * ownedBuildings.length)];
        ev.targetPlotId = target.id;
        ev.offerAmount = Math.round(getBuildingValuation(target) * 1.65);
      }
      s.pendingEvent = ev;
      s.eventCooldownDays = 22 + Math.floor(Math.random() * 14);
      eventTriggered = true;
    }
  }

  // Victory / Bankruptcy checks
  let victoryNow = false;
  if (!s.victoryDismissed && freshSummary.netWorth >= VICTORY_NET_WORTH) {
    s.screen = 'VICTORY';
    s.speed = 0;
    victoryNow = true;
  }

  let bankruptNow = false;
  if (s.cash < -15000 && s.treasuryReserve <= 0 && freshSummary.netWorth < -5000) {
    s.negativeCashDays += 1;
    if (s.negativeCashDays >= 5) {
      s.screen = 'BANKRUPT';
      s.speed = 0;
      bankruptNow = true;
    }
  } else {
    s.negativeCashDays = 0;
  }

  return { nextState: s, pops, milestoneUnlocked, eventTriggered, victoryNow, bankruptNow };
}

export function applyEventChoice(state: GameState, choiceId: string): { nextState: GameState; notice: string } {
  const ev = state.pendingEvent;
  if (!ev) return { nextState: state, notice: '' };
  const choice = ev.card.choices.find((c) => c.id === choiceId);
  if (!choice) return { nextState: state, notice: '' };

  let s: GameState = {
    ...state,
    pendingEvent: null,
    stats: { ...state.stats, eventsResolved: state.stats.eventsResolved + 1 },
  };
  if (choice.cost) {
    s.cash -= choice.cost;
  }

  let notice = s.language === 'ru' ? choice.effectSummaryRu : choice.effectSummary;

  switch (choice.applyKey) {
    case 'air_freight':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Priority Air Freight', labelRu: 'Fast Air Freight', daysLeft: 12, revenueMult: 1.12 }];
      break;
    case 'absorb_delay':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Supply Delay', labelRu: 'Supply Rukawat', daysLeft: 10, revenueMult: 0.75 }];
      break;
    case 'flash_campaign':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Viral Flash Campaign', labelRu: 'Viral Campaign', daysLeft: 14, revenueMult: 1.3 }];
      break;
    case 'organic_ride':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Organic Buzz', labelRu: 'Organic Buzz', daysLeft: 10, revenueMult: 1.1 }];
      break;
    case 'energy_retrofit':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Solar Retrofit Savings', labelRu: 'Solar Bachat', daysLeft: 25, opexMult: 0.82 }];
      break;
    case 'keep_grid':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'High Utility Tariff', labelRu: 'Mehngi Bijli', daysLeft: 14, opexMult: 1.18 }];
      break;
    case 'poach_talent':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Star Team Retention', labelRu: 'Star Team Bonus', daysLeft: 15, revenueMult: 1.15 }];
      break;
    case 'train_internal':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Internal Ramp-Up', labelRu: 'Team Training', daysLeft: 10, revenueMult: 0.88 }];
      break;
    case 'r_and_d_grant':
      s.cash += 18000;
      break;
    case 'short_term_div':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'City Demand Voucher', labelRu: 'City Voucher', daysLeft: 18, revenueMult: 1.2 }];
      break;
    case 'tax_audit_settle':
      s.macro = { ...s.macro, consumerConfidence: clamp(s.macro.consumerConfidence + 0.04, 0.72, 1.3) };
      break;
    case 'tax_audit_fight':
      if (Math.random() < 0.5) {
        notice = s.language === 'ru' ? 'Jeet gaye! Koi fine nahi laga.' : 'Review dismissed with zero penalty.';
      } else {
        s.cash -= 22000;
        notice = s.language === 'ru' ? 'Fine lag gaya: -$22,000' : 'Compliance penalty assessed: -$22,000';
      }
      break;
    case 'accept_buyout':
      if (typeof ev.targetPlotId === 'number' && ev.offerAmount) {
        s.cash += ev.offerAmount;
        s.plots = s.plots.map((p) => (p.id === ev.targetPlotId ? { ...p, building: null } : p));
        notice =
          s.language === 'ru'
            ? `Property bech di! +$${ev.offerAmount.toLocaleString()}`
            : `Sold property for +$${ev.offerAmount.toLocaleString()}!`;
      }
      break;
    case 'reject_buyout':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Independent Growth', labelRu: 'Azad Growth', daysLeft: 10, revenueMult: 1.12 }];
      break;
    case 'supply_lock':
      s.activeBuffs = [...s.activeBuffs, { id: `buff-${s.day}`, label: 'Fixed Supply Contract', labelRu: 'Fixed Supply Deal', daysLeft: 28, opexMult: 0.8 }];
      break;
    case 'spot_market':
    default:
      break;
  }

  s.newsFeed = [
    {
      day: s.day,
      text: `${ev.card.title}: ${choice.label}`,
      textRu: `${ev.card.titleRu}: ${choice.labelRu}`,
      tone: 'neutral' as const,
    },
    ...s.newsFeed,
  ].slice(0, 18);

  return { nextState: recomputeAllPlots(s), notice };
}

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function loadSavedGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.plots)) return null;
    return recomputeAllPlots(parsed);
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
