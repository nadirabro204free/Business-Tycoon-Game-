import { Link2, Eye, EyeOff } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BUSINESS_MAP, DISTRICTS, GRID_COLS, GRID_ROWS } from '../data/gameData';
import {
  BuildingInstance,
  FloatingPop,
  GameState,
  PlotState,
  SynergyLink,
} from '../types/game';
import { renderEffectiveBrandSvg } from '../utils/brandSvg';
import { formatCurrency } from '../utils/format';

interface CityMapProps {
  state: GameState;
  selectedPlotId: number | null;
  onSelectPlot: (id: number) => void;
  synergyLinks: SynergyLink[];
  pops: FloatingPop[];
}

// Isometric projection helper (tile diamond geometry)
const TILE_W = 112;
const TILE_H = 56;
const ORIGIN_X = 460;
const ORIGIN_Y = 128;

function iso(col: number, row: number): { x: number; y: number } {
  return {
    x: ORIGIN_X + (col - row) * (TILE_W / 2),
    y: ORIGIN_Y + (col + row) * (TILE_H / 2),
  };
}

function diamondPoints(cx: number, cy: number, halfW: number, halfH: number): string {
  return `${cx},${cy - halfH} ${cx + halfW},${cy} ${cx},${cy + halfH} ${cx - halfW},${cy}`;
}

function drawIsoPrism(
  cx: number,
  cy: number,
  w: number,
  d: number,
  h: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  stroke = 'rgba(255,255,255,0.14)'
) {
  // Base center at (cx, cy)
  const top = { x: cx, y: cy - d - h };
  const right = { x: cx + w, y: cy - h };
  const bottom = { x: cx, y: cy + d - h };
  const left = { x: cx - w, y: cy - h };

  const bRight = { x: cx + w, y: cy };
  const bBottom = { x: cx, y: cy + d };
  const bLeft = { x: cx - w, y: cy };

  return (
    <g>
      <polygon
        points={`${left.x},${left.y} ${bottom.x},${bottom.y} ${bBottom.x},${bBottom.y} ${bLeft.x},${bLeft.y}`}
        fill={leftColor}
        stroke={stroke}
        strokeWidth="0.7"
      />
      <polygon
        points={`${bottom.x},${bottom.y} ${right.x},${right.y} ${bRight.x},${bRight.y} ${bBottom.x},${bBottom.y}`}
        fill={rightColor}
        stroke={stroke}
        strokeWidth="0.7"
      />
      <polygon
        points={`${top.x},${top.y} ${right.x},${right.y} ${bottom.x},${bottom.y} ${left.x},${left.y}`}
        fill={topColor}
        stroke={stroke}
        strokeWidth="0.7"
      />
    </g>
  );
}

function shadeHex(hex: string, pct: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * (1 + pct))));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * (1 + pct))));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * (1 + pct))));
  return `rgb(${r},${g},${b})`;
}

const BuildingGraphic: React.FC<{
  building: BuildingInstance;
  cx: number;
  cy: number;
  isNight: boolean;
  isFlagship: boolean;
  brandCompactSvg: string;
}> = ({ building, cx, cy, isNight, isFlagship, brandCompactSvg }) => {
  const def = BUSINESS_MAP[building.type];
  const baseY = cy + 6;
  const t = building.tier;
  const constructing = building.constructionDaysLeft > 0;

  if (constructing) {
    const progress =
      1 - building.constructionDaysLeft / Math.max(1, building.totalConstructionDays);
    return (
      <g>
        {drawIsoPrism(cx, baseY, 26, 13, 10 + progress * 14, '#475569', '#334155', '#1E293B', '#94A3B8')}
        {/* Crane arm */}
        <line x1={cx - 18} y1={baseY - 4} x2={cx - 18} y2={baseY - 48} stroke="#D99B26" strokeWidth="2.5" />
        <line x1={cx - 26} y1={baseY - 44} x2={cx + 22} y2={baseY - 48} stroke="#E5B24C" strokeWidth="2" />
        <line x1={cx + 12} y1={baseY - 46} x2={cx + 12} y2={baseY - 26} stroke="#CBD5E1" strokeWidth="0.9" strokeDasharray="2 2" />
        {/* Progress bar */}
        <rect x={cx - 22} y={baseY - 62} width={44} height={6} rx={3} fill="rgba(11,15,21,0.9)" stroke="rgba(217,155,38,0.6)" strokeWidth="0.8" />
        <rect x={cx - 20.5} y={baseY - 60.5} width={Math.max(4, 41 * progress)} height={3} rx={1.5} fill="#D99B26" />
      </g>
    );
  }

  const windowGlow = isNight ? '#FDE68A' : '#E0F2FE';
  const windowOpacity = isNight ? 0.92 : 0.45;

  const top = shadeHex(def.color, 0.22);
  const left = shadeHex(def.color, -0.05);
  const right = shadeHex(def.color, -0.26);

  // Height grows richly per tier
  const mainH =
    building.type === 'tower'
      ? 36 + t * 18
      : building.type === 'cloud'
      ? 24 + t * 12
      : building.type === 'foundry'
      ? 22 + t * 9
      : building.type === 'apparel'
      ? 20 + t * 10
      : building.type === 'logistics'
      ? 14 + t * 7
      : 16 + t * 8;

  const w = building.type === 'logistics' ? 32 : building.type === 'foundry' ? 30 : 25 + Math.min(t, 3) * 1.5;
  const d = w * 0.5;

  const renderWindows = (rows: number, yStart: number) => {
    const els: React.ReactNode[] = [];
    for (let r = 0; r < rows; r++) {
      const yOff = yStart - r * 8.5;
      if (yOff < baseY - mainH + 6) break;
      // Right face windows (rising along +x, -y slope of 0.5)
      for (let c = 0; c < 3; c++) {
        const x1 = cx + 4.5 + c * 6.5;
        const y1 = yOff + 2.2 - c * 3.25;
        const ww = 3.6;
        const wh = 4.2;
        els.push(
          <polygon
            key={`r-${r}-${c}`}
            points={`${x1},${y1} ${x1 + ww},${y1 - ww * 0.5} ${x1 + ww},${y1 - ww * 0.5 - wh} ${x1},${y1 - wh}`}
            fill={windowGlow}
            opacity={windowOpacity * (c === 1 && isNight ? 0.55 : 1)}
          />
        );
      }
      // Left face windows (falling along +x, +y slope of 0.5)
      for (let c = 0; c < 3; c++) {
        const x1 = cx - 19.5 + c * 6.5;
        const y1 = yOff - 5.2 + c * 3.25;
        const ww = 3.6;
        const wh = 4.2;
        els.push(
          <polygon
            key={`l-${r}-${c}`}
            points={`${x1},${y1} ${x1 + ww},${y1 + ww * 0.5} ${x1 + ww},${y1 + ww * 0.5 - wh} ${x1},${y1 - wh}`}
            fill={windowGlow}
            opacity={windowOpacity * 0.7}
          />
        );
      }
    }
    return els;
  };

  return (
    <g>
      {/* Subtle ground shadow */}
      <polygon
        points={diamondPoints(cx + 3, baseY + 2, w + 4, d + 2)}
        fill="rgba(0,0,0,0.42)"
      />

      {/* Base podium */}
      {t >= 3 && drawIsoPrism(cx, baseY, w + 5, d + 2.5, 6, '#334155', '#1E293B', '#0F172A')}

      {/* Main building body */}
      {drawIsoPrism(cx, baseY - (t >= 3 ? 4 : 0), w, d, mainH, top, left, right)}

      {/* Windows */}
      {building.type !== 'logistics' && renderWindows(Math.min(10, Math.floor(mainH / 9)), baseY - 12)}

      {/* Type-specific architectural roof details */}
      {building.type === 'cafe' && (
        <g>
          {/* Warm striped awning / sign roof */}
          {drawIsoPrism(cx, baseY - mainH - (t >= 3 ? 4 : 0), w * 0.72, d * 0.72, 4, '#F3C98B', '#D99B26', '#A16207')}
          {t >= 2 && <circle cx={cx} cy={baseY - mainH - 12} r={3.5} fill="#FDE68A" opacity="0.9" />}
        </g>
      )}

      {building.type === 'logistics' && (
        <g>
          {/* Solar roof panels */}
          <polygon
            points={diamondPoints(cx - 8, baseY - mainH - 1, 10, 5)}
            fill="#0EA5E9"
            stroke="#BAE6FD"
            strokeWidth="0.6"
            opacity="0.88"
          />
          <polygon
            points={diamondPoints(cx + 9, baseY - mainH - 2, 10, 5)}
            fill="#0284C7"
            stroke="#BAE6FD"
            strokeWidth="0.6"
            opacity="0.88"
          />
        </g>
      )}

      {building.type === 'apparel' && (
        <g>
          {drawIsoPrism(cx, baseY - mainH - (t >= 3 ? 4 : 0), w * 0.6, d * 0.6, 5, '#A7F3D0', '#10B981', '#047857')}
        </g>
      )}

      {building.type === 'foundry' && (
        <g>
          {/* Cooling stacks */}
          <rect x={cx - 12} y={baseY - mainH - 16} width={6} height={16} rx={1} fill="#64748B" stroke="#CBD5E1" strokeWidth="0.6" />
          <rect x={cx + 5} y={baseY - mainH - 12} width={6} height={12} rx={1} fill="#475569" stroke="#CBD5E1" strokeWidth="0.6" />
          <ellipse cx={cx - 9} cy={baseY - mainH - 16} rx={3} ry={1.4} fill="#E2E8F0" />
        </g>
      )}

      {building.type === 'cloud' && (
        <g>
          {/* Glowing server crown */}
          {drawIsoPrism(cx, baseY - mainH - (t >= 3 ? 4 : 0), w * 0.56, d * 0.56, 7, '#A5B4FC', '#4F46E5', '#312E81')}
          <line x1={cx} y1={baseY - mainH - 14} x2={cx} y2={baseY - mainH - 28} stroke="#818CF8" strokeWidth="1.6" />
          <circle cx={cx} cy={baseY - mainH - 29} r={2.4} fill="#38BDF8" />
        </g>
      )}

      {building.type === 'tower' && (
        <g>
          {/* Crown setback & spire */}
          {drawIsoPrism(cx, baseY - mainH - (t >= 3 ? 4 : 0), w * 0.68, d * 0.68, 14, '#FDE68A', '#D99B26', '#92400E')}
          {t >= 4 && (
            <ellipse
              cx={cx}
              cy={baseY - mainH - 20}
              rx={8}
              ry={4}
              fill="#1E293B"
              stroke="#FDE68A"
              strokeWidth="0.9"
            />
          )}
          <line x1={cx} y1={baseY - mainH - 18} x2={cx} y2={baseY - mainH - 36} stroke="#FDE68A" strokeWidth="1.6" />
          <circle cx={cx} cy={baseY - mainH - 37} r={2.2} fill="#F59E0B" />
        </g>
      )}

      {/* Flagship custom brand crest mounted via foreignObject */}
      {isFlagship && (
        <g transform={`translate(${cx - 12}, ${baseY - mainH - (building.type === 'tower' ? 64 : 46)})`}>
          <line x1={12} y1={24} x2={12} y2={30} stroke="#D99B26" strokeWidth="1.2" />
          <foreignObject x={0} y={0} width={24} height={22}>
            <div
              className="w-6 h-[22px] rounded shadow-lg overflow-hidden"
              dangerouslySetInnerHTML={{ __html: brandCompactSvg }}
            />
          </foreignObject>
        </g>
      )}

      {/* Tier badge on front edge */}
      <g transform={`translate(${cx}, ${cy + 20})`}>
        <rect
          x={-20}
          y={-7}
          width={40}
          height={13}
          rx={3}
          fill="rgba(11, 15, 21, 0.88)"
          stroke={def.accentColor}
          strokeOpacity={0.55}
          strokeWidth={0.7}
        />
        <text
          x={0}
          y={2.5}
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="7.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="600"
        >
          {def.shortTag} T{building.tier}
        </text>
      </g>

      {/* Alert marker */}
      {building.efficiencyAlert && (
        <g transform={`translate(${cx + 22}, ${baseY - mainH - 6})`}>
          <circle r={6.5} fill="#EF4444" stroke="#0B0F15" strokeWidth="1.2" />
          <text y={2.5} textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">
            !
          </text>
        </g>
      )}
    </g>
  );
};

export const CityMap: React.FC<CityMapProps> = ({
  state,
  selectedPlotId,
  onSelectPlot,
  synergyLinks,
  pops,
}) => {
  const [hoveredPlotId, setHoveredPlotId] = useState<number | null>(null);
  const [showSynergies, setShowSynergies] = useState(true);

  const dayOfYear = ((state.day - 1) % 360) + 1;
  const isNight = dayOfYear % 90 > 62;
  const isDusk = dayOfYear % 90 > 46 && !isNight;

  const brandCompactSvg = useMemo(() => renderEffectiveBrandSvg(state.brand, true), [state.brand]);

  // Flagship plot = highest tier, then highest profit
  const flagshipPlotId = useMemo(() => {
    let best: PlotState | null = null;
    for (const p of state.plots) {
      if (!p.building) continue;
      if (
        !best ||
        !best.building ||
        p.building.tier > best.building.tier ||
        (p.building.tier === best.building.tier && p.building.lastRevenue > best.building.lastRevenue)
      ) {
        best = p;
      }
    }
    return best?.id ?? null;
  }, [state.plots]);

  // Render plots in painter's order (row + col ascending)
  const sortedPlots = useMemo(
    () => [...state.plots].sort((a, b) => a.row + a.col - (b.row + b.col) || a.row - b.row),
    [state.plots]
  );

  const ambientBg = isNight
    ? 'from-[#070B12] via-[#0B1220] to-[#080D15]'
    : isDusk
    ? 'from-[#141724] via-[#101826] to-[#0B1018]'
    : 'from-[#0F1722] via-[#0D141E] to-[#0A0F16]';

  const ownedCount = state.plots.filter((p) => p.owned).length;
  const builtCount = state.plots.filter((p) => p.building).length;

  return (
    <div className="flex flex-col h-full rounded-xl bg-[#121821] border border-white/8 overflow-hidden">
      {/* Compact City toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-white/8 bg-[#121821]">
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="font-display font-semibold text-sm text-white">Harbor City Grid</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-400">
            {builtCount}/{GRID_COLS * GRID_ROWS} Active Sites
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[#E5B24C]">
            {synergyLinks.length} Synergy Links
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-slate-400">
            {ownedCount} Owned Lots
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowSynergies((v) => !v)}
          className="flex items-center gap-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          <Link2 className="w-3.5 h-3.5 text-[#D99B26]" />
          <span>{showSynergies ? 'Hide Synergies' : 'Show Synergies'}</span>
          {showSynergies ? <Eye className="w-3 h-3 text-slate-400" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
        </button>
      </div>

      {/* Isometric interactive viewport */}
      <div className={`relative flex-1 min-h-[380px] bg-gradient-to-b ${ambientBg} overflow-hidden flex items-center justify-center`}>
        <svg
          viewBox="0 0 920 495"
          className="w-full h-full max-h-[620px] select-none"
          role="img"
          aria-label="Interactive isometric city grid"
        >
          <defs>
            <linearGradient id="harborWater" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0C2A42" />
              <stop offset="100%" stopColor="#071929" />
            </linearGradient>
            <radialGradient id="cityGlow" cx="50%" cy="48%" r="48%">
              <stop offset="0%" stopColor={isNight ? 'rgba(217,155,38,0.14)' : 'rgba(56,189,248,0.08)'} />
              <stop offset="100%" stopColor="rgba(11,15,21,0)" />
            </radialGradient>
          </defs>

          {/* Subtle ambient city glow */}
          <rect x="0" y="0" width="920" height="495" fill="url(#cityGlow)" />

          {/* Harbor water basin along lower-left edge */}
          <polygon
            points="10,275 430,485 40,495 0,340"
            fill="url(#harborWater)"
            opacity="0.85"
          />
          <g className="animate-water">
            <line x1="65" y1="342" x2="145" y2="382" stroke="#38BDF8" strokeWidth="1.2" strokeLinecap="round" opacity="0.3" />
            <line x1="175" y1="400" x2="275" y2="450" stroke="#7DD3FC" strokeWidth="1.2" strokeLinecap="round" opacity="0.25" />
            <line x1="55" y1="395" x2="120" y2="428" stroke="#38BDF8" strokeWidth="1" strokeLinecap="round" opacity="0.2" />
          </g>

          {/* District backdrop labels (quiet editorial labels along perimeter) */}
          <text x="155" y="155" fill="rgba(16,185,129,0.75)" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="600" letterSpacing="1.1">
            RETAIL PLAZA
          </text>
          <text x="645" y="148" fill="rgba(217,155,38,0.82)" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="600" letterSpacing="1.1">
            DOWNTOWN CORE
          </text>
          <text x="115" y="315" fill="rgba(56,189,248,0.78)" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="600" letterSpacing="1.1">
            HARBOR LOGISTICS
          </text>
          <text x="695" y="340" fill="rgba(129,140,248,0.82)" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="600" letterSpacing="1.1">
            TECH CORRIDOR
          </text>

          {/* Base ground tiles first */}
          {sortedPlots.map((plot) => {
            const { x, y } = iso(plot.col, plot.row);
            const dist = DISTRICTS[plot.district];
            const isSelected = selectedPlotId === plot.id;
            const isHovered = hoveredPlotId === plot.id;
            const baseFill = plot.owned
              ? plot.building
                ? '#1A2330'
                : '#17222D'
              : '#10161F';

            return (
              <g
                key={`tile-${plot.id}`}
                onClick={() => onSelectPlot(plot.id)}
                onMouseEnter={() => setHoveredPlotId(plot.id)}
                onMouseLeave={() => setHoveredPlotId(null)}
                className="cursor-pointer"
              >
                {/* Slab side depth */}
                <polygon
                  points={`${x - TILE_W / 2 + 2},${y} ${x},${y + TILE_H / 2 - 1} ${x},${y + TILE_H / 2 + 6} ${x - TILE_W / 2 + 2},${y + 7}`}
                  fill="#0A0E14"
                />
                <polygon
                  points={`${x},${y + TILE_H / 2 - 1} ${x + TILE_W / 2 - 2},${y} ${x + TILE_W / 2 - 2},${y + 7} ${x},${y + TILE_H / 2 + 6}`}
                  fill="#070A0F"
                />
                {/* Tile surface */}
                <polygon
                  points={diamondPoints(x, y, TILE_W / 2 - 2, TILE_H / 2 - 1)}
                  fill={baseFill}
                  stroke={
                    isSelected
                      ? '#D99B26'
                      : isHovered
                      ? '#E5B24C'
                      : plot.owned
                      ? dist.borderColor
                      : 'rgba(148,163,184,0.16)'
                  }
                  strokeWidth={isSelected ? 2.2 : isHovered ? 1.6 : 0.9}
                />
                {/* District tint overlay */}
                <polygon
                  points={diamondPoints(x, y, TILE_W / 2 - 4, TILE_H / 2 - 3)}
                  fill={dist.tint}
                  opacity={plot.owned ? 1 : 0.45}
                />

                {/* Empty lot label */}
                {!plot.building && (
                  <g>
                    {plot.owned ? (
                      <>
                        <text
                          x={x}
                          y={y - 1}
                          textAnchor="middle"
                          fill="#E5B24C"
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          + BUILD
                        </text>
                        <text
                          x={x}
                          y={y + 10}
                          textAnchor="middle"
                          fill="rgba(226,232,240,0.55)"
                          fontSize="7"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                        >
                          OWNED LOT
                        </text>
                      </>
                    ) : (
                      <text
                        x={x}
                        y={y + 3}
                        textAnchor="middle"
                        fill="rgba(148,163,184,0.62)"
                        fontSize="8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatCurrency(plot.landCost, true)}
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}

          {/* Synergy link arcs between adjacent synergistic sites */}
          {showSynergies &&
            synergyLinks.map((link) => {
              const p1 = state.plots[link.fromPlotId];
              const p2 = state.plots[link.toPlotId];
              if (!p1 || !p2) return null;
              const a = iso(p1.col, p1.row);
              const b = iso(p2.col, p2.row);
              const highlighted = selectedPlotId === link.fromPlotId || selectedPlotId === link.toPlotId;
              return (
                <g key={`syn-${link.fromPlotId}-${link.toPlotId}`} className="pointer-events-none">
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={highlighted ? '#FDE68A' : '#D99B26'}
                    strokeWidth={highlighted ? 2.6 : 1.7}
                    strokeDasharray="6 6"
                    opacity={highlighted ? 0.95 : 0.65}
                    className="animate-dash-flow"
                  />
                  <circle cx={(a.x + b.x) / 2} cy={(a.y + b.y) / 2} r={8.5} fill="#0B0F15" stroke="#D99B26" strokeWidth="1" />
                  <text
                    x={(a.x + b.x) / 2}
                    y={(a.y + b.y) / 2 + 2.8}
                    textAnchor="middle"
                    fill="#E5B24C"
                    fontSize="6.8"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    +{link.bonusPct}%
                  </text>
                </g>
              );
            })}

          {/* Buildings in painter's order */}
          {sortedPlots.map((plot) => {
            if (!plot.building) return null;
            const { x, y } = iso(plot.col, plot.row);
            return (
              <g
                key={`bld-${plot.id}`}
                onClick={() => onSelectPlot(plot.id)}
                onMouseEnter={() => setHoveredPlotId(plot.id)}
                onMouseLeave={() => setHoveredPlotId(null)}
                className="cursor-pointer"
              >
                <BuildingGraphic
                  building={plot.building}
                  cx={x}
                  cy={y}
                  isNight={isNight}
                  isFlagship={plot.id === flagshipPlotId}
                  brandCompactSvg={brandCompactSvg}
                />
              </g>
            );
          })}

          {/* Floating profit popups */}
          {pops.map((pop) => {
            const p = state.plots[pop.plotId];
            if (!p) return null;
            const { x, y } = iso(p.col, p.row);
            return (
              <text
                key={pop.id}
                x={x}
                y={y - 54}
                textAnchor="middle"
                fill={pop.positive ? '#34D399' : '#F87171'}
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
                className="animate-float-pop pointer-events-none"
                style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))' }}
              >
                {pop.text}
              </text>
            );
          })}
        </svg>

        {/* Quiet ambient lighting badge (bottom-left inside map canvas) */}
        <div className="absolute bottom-3 left-4 flex items-center gap-3 text-[11px] text-slate-400 pointer-events-none">
          <span>{isNight ? 'Night Shift' : isDusk ? 'Golden Dusk' : 'Trading Day'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {state.language === 'ru'
              ? 'Adjacent businesses jorein synergy bonus ke liye'
              : 'Place matching industries adjacent for synergy bonuses'}
          </span>
        </div>
      </div>

      {/* Clean District legend footer */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-4 py-2.5 border-t border-white/8 bg-[#0E131B] text-[11px]">
        {(['retail', 'downtown', 'harbor', 'tech'] as const).map((dId) => {
          const d = DISTRICTS[dId];
          return (
            <div key={dId} className="min-w-0">
              <div className="font-medium text-slate-200 truncate">{state.language === 'ru' ? d.nameRu : d.name}</div>
              <div className="text-slate-400 truncate">{state.language === 'ru' ? d.bonusLabelRu : d.bonusLabel}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
