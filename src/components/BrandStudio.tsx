import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  Upload,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { BRAND_PALETTES, createDefaultBrand } from '../data/gameData';
import { BrandLogoState, CrestTemplate, GameState } from '../types/game';
import { parseImportedSvg, renderEffectiveBrandSvg } from '../utils/brandSvg';
import { t } from '../utils/i18n';

interface BrandStudioProps {
  state: GameState;
  onApplyBrand: (brand: BrandLogoState) => void;
}

const TEMPLATES: { id: CrestTemplate; label: string }[] = [
  { id: 'horizon', label: 'Horizon' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'compass', label: 'Compass' },
  { id: 'shield', label: 'Shield' },
  { id: 'prism', label: 'Prism' },
];

export const BrandStudio: React.FC<BrandStudioProps> = ({ state, onApplyBrand }) => {
  const [draft, setDraft] = useState<BrandLogoState>(state.brand);
  const [previewSurface, setPreviewSurface] = useState<'dark' | 'light' | 'check'>('dark');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const svgMarkup = useMemo(() => renderEffectiveBrandSvg(draft, false), [draft]);

  const toggleLayer = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
    }));
  };

  const moveLayer = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draft.layers.length) return;
    setDraft((prev) => {
      const next = [...prev.layers];
      const [item] = next.splice(index, 1);
      next.splice(nextIdx, 0, item);
      return { ...prev, layers: next };
    });
  };

  const handleExport = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(draft.code || 'meridian').toLowerCase()}-crest.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseImportedSvg(text);
      setDraft((prev) => ({
        ...prev,
        mode: 'imported',
        importedSvgRaw: parsed.sanitized,
        layers: parsed.layers,
        importedTexts: parsed.texts,
      }));
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to import SVG file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleReset = () => {
    setImportError(null);
    setDraft(createDefaultBrand(state.companyName, state.ticker));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-panel-enter">
      {/* Left: Live SVG Canvas Preview */}
      <div className="lg:col-span-7 rounded-xl bg-[#121821] border border-white/8 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Editable-Layer Brand Studio</h2>
            <p className="text-xs text-slate-400">
              {state.language === 'ru'
                ? 'Company crest ke layers toggle & reorder karein, text edit karein aur empire HQ par lagayein.'
                : 'Toggle and reorder SVG <g> layers, edit copy live, import/sanitize custom SVG files, and mount to your HQ.'}
            </p>
          </div>
          <div className="flex items-center gap-1 bg-[#0B0F15] p-1 rounded-lg border border-white/8">
            {(['dark', 'light', 'check'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewSurface(mode)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded capitalize transition-colors ${
                  previewSurface === mode ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Preview Stage */}
        <div
          className={`flex-1 min-h-[290px] rounded-xl border border-white/8 flex items-center justify-center p-6 sm:p-10 transition-colors ${
            previewSurface === 'light'
              ? 'bg-slate-100'
              : previewSurface === 'check'
              ? 'bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px] bg-[#0F172A]'
              : 'bg-[#090D13]'
          }`}
        >
          <div
            className="w-full max-w-[460px] aspect-[32/21] drop-shadow-2xl"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>

        {importError && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
            {importError}
          </div>
        )}

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".svg,image/svg+xml"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              {t(state.language, 'importSvg')}
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {t(state.language, 'exportSvg')}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(state.language, 'resetStudio')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onApplyBrand({ ...draft, appliedAt: Date.now() })}
            className="flex items-center gap-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E5B24C] text-[#0B0F15] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            {t(state.language, 'applyBrand')}
          </button>
        </div>
      </div>

      {/* Right: Layer stack + Live Copy & Color controls */}
      <div className="lg:col-span-5 space-y-4">
        {/* Layers panel */}
        <div className="rounded-xl bg-[#121821] border border-white/8 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#D99B26]" />
              <span>SVG Layer Stack</span>
            </h3>
            <span className="font-mono text-[11px] text-slate-400">
              {draft.mode === 'imported' ? 'Imported SVG (Sanitized)' : 'Top draws last'}
            </span>
          </div>
          <div className="space-y-1.5">
            {draft.layers.map((layer, idx) => (
              <div
                key={layer.id}
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 border text-xs transition-colors ${
                  layer.visible
                    ? 'bg-[#0E131B] border-white/10 text-slate-100'
                    : 'bg-[#0B0F15]/60 border-white/5 text-slate-500'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleLayer(layer.id)}
                    aria-label={`Toggle ${layer.label}`}
                    className="text-slate-300 hover:text-[#D99B26] transition-colors shrink-0"
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <span className="truncate font-medium">{layer.label}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveLayer(idx, -1)}
                    aria-label={`Move ${layer.label} up`}
                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draft.layers.length - 1}
                    onClick={() => moveLayer(idx, 1)}
                    aria-label={`Move ${layer.label} down`}
                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Text & Style Controls */}
        <div className="rounded-xl bg-[#121821] border border-white/8 p-4 space-y-4">
          {draft.mode === 'studio' ? (
            <>
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">Crest Geometry</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, template: tpl.id }))}
                      className={`rounded-md py-1.5 text-[11px] font-medium border transition-colors ${
                        draft.template === tpl.id
                          ? 'bg-[#D99B26]/15 border-[#D99B26] text-[#E5B24C]'
                          : 'bg-[#0E131B] border-white/8 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] text-slate-400">Wordmark Copy</label>
                  <input
                    type="text"
                    maxLength={22}
                    value={draft.brandName}
                    onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                    className="w-full rounded-md bg-[#0B0F15] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#D99B26]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-400">Seal Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={draft.code}
                    onChange={(e) => setDraft((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    className="w-full rounded-md bg-[#0B0F15] border border-white/12 px-2.5 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-[#D99B26]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-400">Tagline Copy</label>
                <input
                  type="text"
                  maxLength={36}
                  value={draft.tagline}
                  onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
                  className="w-full rounded-md bg-[#0B0F15] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#D99B26]"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">Executive Palettes</div>
                <div className="flex flex-wrap gap-1.5">
                  {BRAND_PALETTES.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          primaryColor: pal.primary,
                          accentColor: pal.accent,
                          bgColor: pal.bg,
                          textColor: pal.text,
                        }))
                      }
                      className="flex items-center gap-1.5 rounded-md bg-[#0E131B] border border-white/10 hover:border-white/25 px-2 py-1 text-[11px] text-slate-300 transition-colors"
                    >
                      <span className="w-2.5 h-2.5 rounded-sm border border-white/20" style={{ backgroundColor: pal.accent }} />
                      <span>{pal.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1">
                {(
                  [
                    { key: 'accentColor', label: 'Accent' },
                    { key: 'primaryColor', label: 'Primary' },
                    { key: 'bgColor', label: 'Backdrop' },
                    { key: 'textColor', label: 'Ink' },
                  ] as const
                ).map((c) => (
                  <label key={c.key} className="space-y-1 text-[11px] text-slate-400 cursor-pointer">
                    <span className="block">{c.label}</span>
                    <input
                      type="color"
                      value={draft[c.key]}
                      onChange={(e) => setDraft((p) => ({ ...p, [c.key]: e.target.value }))}
                      className="w-full h-8 rounded bg-transparent border border-white/12 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="text-xs font-medium text-white">Editable SVG Text Nodes</div>
              {Object.keys(draft.importedTexts).length === 0 ? (
                <p className="text-xs text-slate-400">
                  No &lt;text&gt; nodes detected in this SVG. You can still toggle and reorder its &lt;g&gt; layers above.
                </p>
              ) : (
                Object.entries(draft.importedTexts).map(([k, val]) => (
                  <div key={k} className="space-y-1">
                    <label className="text-[11px] text-slate-400">Text Node #{Number(k) + 1}</label>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          importedTexts: { ...p.importedTexts, [k]: e.target.value },
                        }))
                      }
                      className="w-full rounded-md bg-[#0B0F15] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#D99B26]"
                    />
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
