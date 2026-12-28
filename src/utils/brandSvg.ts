import DOMPurify from 'dompurify';
import { BrandLogoState, CrestTemplate } from '../types/game';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getEmblemMarkup(template: CrestTemplate, primary: string, accent: string): string {
  switch (template) {
    case 'diamond':
      return `
        <polygon points="160,36 206,82 160,128 114,82" fill="${primary}" stroke="${accent}" stroke-width="3" />
        <polygon points="160,52 190,82 160,112 130,82" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.85" />
        <circle cx="160" cy="82" r="9" fill="${accent}" />
      `;
    case 'horizon':
      return `
        <path d="M110 110 L132 62 L148 110 Z" fill="${primary}" stroke="${accent}" stroke-width="2" />
        <path d="M138 110 L160 40 L182 110 Z" fill="${accent}" opacity="0.95" />
        <path d="M172 110 L188 68 L210 110 Z" fill="${primary}" stroke="${accent}" stroke-width="2" />
        <line x1="96" y1="116" x2="224" y2="116" stroke="${accent}" stroke-width="2.5" stroke-linecap="round" />
      `;
    case 'compass':
      return `
        <circle cx="160" cy="82" r="40" fill="${primary}" stroke="${accent}" stroke-width="2.5" />
        <polygon points="160,34 169,73 208,82 169,91 160,130 151,91 112,82 151,73" fill="${accent}" />
        <circle cx="160" cy="82" r="10" fill="${primary}" stroke="${accent}" stroke-width="2" />
      `;
    case 'shield':
      return `
        <path d="M160 36 L204 52 L198 94 C194 112 178 125 160 132 C142 125 126 112 122 94 L116 52 Z" fill="${primary}" stroke="${accent}" stroke-width="3" />
        <path d="M140 84 L160 60 L180 84 L160 108 Z" fill="none" stroke="${accent}" stroke-width="2.5" />
        <circle cx="160" cy="84" r="6" fill="${accent}" />
      `;
    case 'prism':
      return `
        <polygon points="160,38 206,112 114,112" fill="${primary}" stroke="${accent}" stroke-width="3" />
        <line x1="160" y1="38" x2="160" y2="112" stroke="${accent}" stroke-width="2" opacity="0.8" />
        <polygon points="160,64 182,102 138,102" fill="${accent}" opacity="0.9" />
      `;
  }
}

export function buildStudioSvg(brand: BrandLogoState, compact = false): string {
  const name = escapeXml(brand.brandName.trim() || 'MERIDIAN');
  const tagline = escapeXml(brand.tagline.trim() || 'Capital · Industry');
  const code = escapeXml(brand.code.trim().toUpperCase().slice(0, 6) || 'MRDN');

  const layerMap: Record<string, string> = {
    bg: `<g id="layer-bg" data-label="Backdrop Frame">
      <rect x="6" y="6" width="308" height="198" rx="14" fill="${brand.bgColor}" stroke="${brand.accentColor}" stroke-width="2" stroke-opacity="0.65" />
      <rect x="14" y="14" width="292" height="182" rx="10" fill="none" stroke="${brand.primaryColor}" stroke-width="1" stroke-opacity="0.9" />
    </g>`,
    rings: `<g id="layer-rings" data-label="Accent Grid Lines">
      <line x1="28" y1="42" x2="292" y2="42" stroke="${brand.accentColor}" stroke-width="0.6" opacity="0.24" />
      <line x1="28" y1="168" x2="292" y2="168" stroke="${brand.accentColor}" stroke-width="0.6" opacity="0.24" />
      <circle cx="160" cy="82" r="54" fill="none" stroke="${brand.accentColor}" stroke-width="0.7" stroke-dasharray="3 4" opacity="0.35" />
    </g>`,
    emblem: `<g id="layer-emblem" data-label="Geometric Crest">
      ${getEmblemMarkup(brand.template, brand.primaryColor, brand.accentColor)}
    </g>`,
    wordmark: compact
      ? `<g id="layer-wordmark" data-label="Brand Wordmark"></g>`
      : `<g id="layer-wordmark" data-label="Brand Wordmark">
          <text x="160" y="156" text-anchor="middle" fill="${brand.textColor}" font-family="Bricolage Grotesque, Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700" letter-spacing="1.5">${name}</text>
        </g>`,
    tagline: compact
      ? `<g id="layer-tagline" data-label="Tagline Copy"></g>`
      : `<g id="layer-tagline" data-label="Tagline Copy">
          <text x="160" y="179" text-anchor="middle" fill="${brand.accentColor}" font-family="JetBrains Mono, monospace" font-size="9.5" letter-spacing="2.2">${tagline.toUpperCase()}</text>
        </g>`,
    badge: compact
      ? `<g id="layer-badge" data-label="Ticker Seal"></g>`
      : `<g id="layer-badge" data-label="Ticker Seal">
          <rect x="242" y="22" width="54" height="20" rx="4" fill="${brand.primaryColor}" stroke="${brand.accentColor}" stroke-width="1" />
          <text x="269" y="35.5" text-anchor="middle" fill="${brand.accentColor}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="600" letter-spacing="1">${code}</text>
        </g>`,
  };

  if (compact) {
    const emblemOnly = brand.layers.find((l) => l.id === 'emblem')?.visible !== false;
    return sanitizeSvgString(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="96 22 128 118" width="100%" height="100%">
        <rect x="102" y="28" width="116" height="106" rx="16" fill="${brand.bgColor}" stroke="${brand.accentColor}" stroke-width="2.5" stroke-opacity="0.7" />
        ${emblemOnly ? getEmblemMarkup(brand.template, brand.primaryColor, brand.accentColor) : ''}
      </svg>`
    );
  }

  const orderedGroups = brand.layers
    .filter((l) => l.visible)
    .map((l) => layerMap[l.id] || '')
    .join('\n');

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 210" width="100%" height="100%">
    ${orderedGroups}
  </svg>`;

  return sanitizeSvgString(raw);
}

export function sanitizeSvgString(svg: string): string {
  return DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true } });
}

export function parseImportedSvg(rawSvg: string): {
  sanitized: string;
  layers: BrandLogoState['layers'];
  texts: Record<string, string>;
} {
  const sanitized = sanitizeSvgString(rawSvg);
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitized, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) {
    throw new Error('No valid <svg> element found in file.');
  }

  const groups = Array.from(svgEl.children).filter((el) => el.tagName.toLowerCase() === 'g');
  const layers: BrandLogoState['layers'] = groups.map((g, i) => {
    const id = g.getAttribute('id') || `import-layer-${i + 1}`;
    g.setAttribute('id', id);
    const label = g.getAttribute('data-label') || g.getAttribute('id') || `Layer ${i + 1}`;
    return { id, label, visible: true, type: 'custom' };
  });

  if (layers.length === 0) {
    layers.push({ id: 'root-svg', label: 'Vector Canvas', visible: true, type: 'custom' });
  }

  const texts: Record<string, string> = {};
  Array.from(svgEl.querySelectorAll('text')).forEach((node, idx) => {
    texts[String(idx)] = node.textContent || '';
  });

  return { sanitized: svgEl.outerHTML, layers, texts };
}

export function renderEffectiveBrandSvg(brand: BrandLogoState, compact = false): string {
  if (brand.mode === 'imported' && brand.importedSvgRaw && !compact) {
    const clean = sanitizeSvgString(brand.importedSvgRaw);
    const parser = new DOMParser();
    const doc = parser.parseFromString(clean, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (svgEl) {
      // Update text content edits
      Array.from(svgEl.querySelectorAll('text')).forEach((node, idx) => {
        const override = brand.importedTexts[String(idx)];
        if (typeof override === 'string') {
          node.textContent = override;
        }
      });
      // Reorder and toggle visibility of direct child <g> layers
      const groups = new Map<string, Element>();
      Array.from(svgEl.children).forEach((el, i) => {
        if (el.tagName.toLowerCase() === 'g') {
          const id = el.getAttribute('id') || `import-layer-${i + 1}`;
          el.setAttribute('id', id);
          groups.set(id, el);
        }
      });
      if (groups.size > 0) {
        brand.layers.forEach((meta) => {
          const g = groups.get(meta.id);
          if (g) {
            g.setAttribute('visibility', meta.visible ? 'visible' : 'hidden');
            svgEl.appendChild(g);
          }
        });
      }
      svgEl.setAttribute('width', '100%');
      svgEl.setAttribute('height', '100%');
      return sanitizeSvgString(svgEl.outerHTML);
    }
  }
  return buildStudioSvg(brand, compact);
}
