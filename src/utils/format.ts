export function formatCurrency(value: number, compact = false): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(2)}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatSignedCurrency(value: number, compact = true): string {
  if (Math.abs(value) < 0.5) return '$0';
  return value > 0 ? `+${formatCurrency(value, compact)}` : formatCurrency(value, compact);
}

export function formatPercent(value: number, decimals = 1): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function formatCalendarDate(day: number): { label: string; quarter: string; year: number } {
  const year = 1 + Math.floor((day - 1) / 360);
  const dayOfYear = ((day - 1) % 360) + 1;
  const quarterNum = Math.min(4, Math.ceil(dayOfYear / 90));
  const dayInQuarter = ((dayOfYear - 1) % 90) + 1;
  return {
    label: `Y${year} · Q${quarterNum} · D${dayInQuarter}`,
    quarter: `Q${quarterNum}`,
    year,
  };
}
