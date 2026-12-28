export type Language = 'en' | 'ru';

export type Difficulty = 'bootstrapped' | 'venture' | 'mogul';

export type GameScreen = 'TITLE' | 'PLAYING' | 'VICTORY' | 'BANKRUPT';

export type ActiveTab = 'city' | 'markets' | 'finance' | 'growth' | 'brand';

export type DistrictId = 'downtown' | 'harbor' | 'tech' | 'retail';

export type BusinessTypeId =
  | 'cafe'
  | 'logistics'
  | 'apparel'
  | 'foundry'
  | 'cloud'
  | 'tower';

export type MacroPhase = 'EXPANSION' | 'BOOM' | 'STAGFLATION' | 'RECESSION';

export interface BusinessDefinition {
  id: BusinessTypeId;
  name: string;
  nameRu: string;
  sector: string;
  sectorRu: string;
  shortTag: string;
  color: string;
  accentColor: string;
  buildCost: number;
  baseRevenue: number; // daily gross revenue at Tier 1, price 1.0, staffing 1.0
  baseOpex: number; // daily non-wage operating cost
  baseWages: number; // daily payroll at staffing 1.0
  buildDays: number;
  synergiesWith: BusinessTypeId[];
  synergyBonus: number; // e.g., 0.16 = +16%
  preferredDistrict: DistrictId;
  priceElasticity: number; // higher = more sensitive to price hikes
  recessionSensitivity: number; // 0.1 = defensive, 0.45 = cyclical
  description: string;
  descriptionRu: string;
  tierNames: [string, string, string, string, string];
}

export interface BuildingInstance {
  id: string;
  type: BusinessTypeId;
  tier: number; // 1..5
  constructionDaysLeft: number;
  totalConstructionDays: number;
  priceMultiplier: number; // 0.7 .. 1.5
  staffingLevel: number; // 0.6 .. 1.3
  marketingLevel: number; // 0 .. 3
  qualityLevel: number; // 0 .. 3
  hasManager: boolean;
  managerCost: number;
  managerSalary: number;
  totalInvested: number;
  lifetimeProfit: number;
  // Computed each tick for UI inspection
  lastRevenue: number;
  lastOpex: number;
  lastWages: number;
  lastNetProfit: number;
  lastDemandPct: number; // 0..150
  lastSynergyPct: number; // 0..80
  lastDistrictPct: number; // -20..30
  efficiencyAlert: string | null;
}

export interface PlotState {
  id: number; // 0..23 (6x4 grid)
  col: number; // 0..5
  row: number; // 0..3
  district: DistrictId;
  landCost: number;
  owned: boolean;
  building: BuildingInstance | null;
}

export interface SynergyLink {
  fromPlotId: number;
  toPlotId: number;
  fromType: BusinessTypeId;
  toType: BusinessTypeId;
  bonusPct: number;
}

export interface FloatingPop {
  id: number;
  plotId: number;
  text: string;
  positive: boolean;
}

export interface MacroState {
  phase: MacroPhase;
  daysInPhase: number;
  phaseDuration: number;
  interestRate: number; // annual % e.g., 5.2
  inflationRate: number; // annual % e.g., 2.8
  consumerConfidence: number; // 0.7 .. 1.35
  sectorMultipliers: Record<BusinessTypeId, number>;
  lastHeadline: string;
  lastHeadlineRu: string;
}

export interface StockAsset {
  id: string;
  symbol: string;
  name: string;
  category: 'rival' | 'etf' | 'player';
  description: string;
  descriptionRu: string;
  price: number;
  prevPrice: number;
  basePrice: number;
  volatility: number;
  dividendYield: number; // annual %
  sharesOwned: number;
  avgCost: number;
  totalShares: number; // used for market cap
  history: number[]; // last 40 price points
  color: string;
  strategy?: 'aggressive' | 'conservative' | 'marketing' | 'index' | 'commodity';
  netWorth?: number;
}

export interface LoanEntry {
  id: string;
  label: string;
  principal: number;
  remaining: number;
  annualRate: number; // %
  termDays: number;
  daysRemaining: number;
  fixed: boolean;
  dailyPayment: number;
}

export interface TechUpgrade {
  id: string;
  track: 'automation' | 'brand' | 'finance';
  name: string;
  nameRu: string;
  description: string;
  descriptionRu: string;
  cost: number;
  requires?: string;
  effectLabel: string;
  effectLabelRu: string;
}

export interface ExecutiveDef {
  id: 'coo' | 'cmo' | 'cto' | 'cfo';
  name: string;
  role: string;
  roleRu: string;
  portraitUrl: string;
  hireCost: number;
  dailySalary: number;
  summary: string;
  summaryRu: string;
  bonuses: string[];
  bonusesRu: string[];
}

export interface EventChoice {
  id: string;
  label: string;
  labelRu: string;
  detail: string;
  detailRu: string;
  cost?: number;
  effectSummary: string;
  effectSummaryRu: string;
  applyKey:
    | 'air_freight'
    | 'absorb_delay'
    | 'flash_campaign'
    | 'organic_ride'
    | 'tax_audit_settle'
    | 'tax_audit_fight'
    | 'r_and_d_grant'
    | 'short_term_div'
    | 'accept_buyout'
    | 'reject_buyout'
    | 'energy_retrofit'
    | 'keep_grid'
    | 'poach_talent'
    | 'train_internal'
    | 'market_rally_invest'
    | 'hold_cash'
    | 'supply_lock'
    | 'spot_market'
    | 'pr_apology'
    | 'double_down';
}

export interface MarketEventCard {
  id: string;
  title: string;
  titleRu: string;
  body: string;
  bodyRu: string;
  category: 'operations' | 'market' | 'finance' | 'opportunity';
  choices: [EventChoice, EventChoice];
}

export interface ActiveEvent {
  card: MarketEventCard;
  targetPlotId?: number;
  offerAmount?: number;
}

export interface ActiveBuff {
  id: string;
  label: string;
  labelRu: string;
  daysLeft: number;
  revenueMult?: number;
  opexMult?: number;
  targetType?: BusinessTypeId;
}

export interface HistoryPoint {
  day: number;
  cash: number;
  netWorth: number;
  revenue: number;
  profit: number;
}

export interface MilestoneDef {
  id: string;
  title: string;
  titleRu: string;
  description: string;
  descriptionRu: string;
  rewardCash: number;
}

export interface FinancialSummary {
  dailyRevenue: number;
  dailyOpex: number;
  dailyWages: number;
  dailyExecSalaries: number;
  dailyLoanInterest: number;
  dailyTreasuryYield: number;
  dailyDividends: number;
  dailyTaxes: number;
  dailyNetProfit: number;
  buildingAssetValue: number;
  portfolioValue: number;
  totalDebt: number;
  netWorth: number;
  creditRating: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B';
  marketSharePct: number;
}

export type CrestTemplate = 'diamond' | 'horizon' | 'compass' | 'shield' | 'prism';

export interface BrandLayerMeta {
  id: string;
  label: string;
  visible: boolean;
  type: 'builtin' | 'custom';
}

export interface BrandLogoState {
  mode: 'studio' | 'imported';
  template: CrestTemplate;
  brandName: string;
  tagline: string;
  code: string;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  layers: BrandLayerMeta[];
  importedSvgRaw: string | null;
  importedLayerIds: string[];
  importedTexts: Record<string, string>; // key: index as string
  appliedAt: number;
}

export interface ToastNotice {
  id: number;
  title: string;
  detail?: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export interface GameState {
  version: number;
  screen: GameScreen;
  language: Language;
  difficulty: Difficulty;
  companyName: string;
  ticker: string;
  day: number; // integer day count
  dayProgress: number; // 0..1 intra-day progress
  speed: 0 | 1 | 2 | 4;
  muted: boolean;
  cash: number;
  treasuryReserve: number; // parked in safe T-bills earning interest
  lifetimeRevenue: number;
  lifetimeProfit: number;
  ipoLaunched: boolean;
  ipoPrice: number;
  ipoEquitySoldPct: number; // 0 or 25 (can buy back down to 0)
  dividendRatePct: number; // 0..6 annual dividend yield
  legacyLevel: number; // permanent +15% revenue bonus per victory restart
  plots: PlotState[];
  macro: MacroState;
  stocks: StockAsset[];
  loans: LoanEntry[];
  unlockedTech: string[];
  hiredExecs: string[];
  achievedMilestones: string[];
  activeBuffs: ActiveBuff[];
  history: HistoryPoint[];
  newsFeed: { day: number; text: string; textRu: string; tone: 'neutral' | 'good' | 'warn' }[];
  pendingEvent: ActiveEvent | null;
  eventCooldownDays: number;
  brand: BrandLogoState;
  negativeCashDays: number;
  victoryDismissed: boolean;
  stats: {
    buildingsBuilt: number;
    upgradesDone: number;
    tradesMade: number;
    eventsResolved: number;
  };
}
