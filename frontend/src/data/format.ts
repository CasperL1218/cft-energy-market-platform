const DASH = '–';

export const pct = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined || Number.isNaN(v) ? DASH : `${(v * 100).toFixed(digits)}%`;

/** Axis ticks: whole percents stay whole, others get one decimal (0.075 -> '7.5%', not '8%'). */
export const pctTick = (v: number) => `${Number((v * 100).toFixed(1))}%`;

export const signedPct = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined || Number.isNaN(v) ? DASH : `${v > 0 ? '+' : ''}${(v * 100).toFixed(digits)}%`;

export const num = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined || Number.isNaN(v) ? DASH : v.toFixed(digits);

/** '2024-03-08' -> 'Mar 2024' for axis ticks. */
export const monthYear = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export const FEATURE_LABELS: Record<string, string> = {
  crude_mom_4w: 'Crude 4-week momentum',
  ovx_chg: 'OVX change',
  spx_ret: 'S&P 500 return',
  stock_mom_12w: 'Stock 12-week momentum',
  oil_beta: 'Rolling oil beta',
};
export const featureLabel = (f: string) => FEATURE_LABELS[f] ?? f;

export const STRATEGY_LABELS: Record<string, string> = {
  strategy: 'Strategy (top third)',
  strategy_gross: 'Strategy (before costs)',
  equal_weight: 'Equal-weight basket',
  xle: 'XLE buy-and-hold',
};
export const strategyLabel = (name: string) => STRATEGY_LABELS[name] ?? name;

const METRIC_ORDER = Object.keys(STRATEGY_LABELS);
/** Known portfolios in a fixed order (strategy, before costs, benchmarks), unknown names after. */
export const sortByPortfolio = <T extends { name: string }>(rows: T[]) =>
  [...rows].sort((a, b) => {
    const ia = METRIC_ORDER.indexOf(a.name);
    const ib = METRIC_ORDER.indexOf(b.name);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });

/** Turnover as a percent: one decimal below 10% (buy-and-hold drift is ~0.2%), whole percents above. */
export const turnoverPct = (v: number | null | undefined) => pct(v, v != null && Math.abs(v) < 0.1 ? 1 : 0);

/** Percentage points, e.g. 0.067 -> '6.7 pp'. */
export const pp = (v: number) => `${(Math.abs(v) * 100).toFixed(1)} pp`;

export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Short names for coefficient labels ('crude_mom_4w:upstream' -> 'Crude 4w momentum × Upstream'). */
export const FEATURE_SHORT: Record<string, string> = {
  crude_mom_4w: 'Crude 4w momentum',
  ovx_chg: 'OVX change',
  spx_ret: 'S&P 500 return',
  stock_mom_12w: 'Stock 12w momentum',
  oil_beta: 'Oil beta',
};
const partLabel = (p: string) => FEATURE_SHORT[p] ?? FEATURE_LABELS[p] ?? capitalize(p.replace(/_/g, ' '));

export type CoefGroup = 'stock' | 'subsector' | 'feature';

/**
 * Split a coefficient name on ':' into the market (or stock) feature and its interaction term.
 * - no ':'                         -> stock-level feature
 * - modifier is a known feature    -> market × stock feature (e.g. crude_mom_4w:oil_beta)
 * - any other modifier             -> market × subsector (e.g. crude_mom_4w:upstream)
 */
export function parseCoef(name: string) {
  const [base, ...rest] = name.split(':');
  const mod = rest.length ? rest.join(':') : null;
  const group: CoefGroup = mod === null ? 'stock' : mod in FEATURE_SHORT || mod in FEATURE_LABELS ? 'feature' : 'subsector';
  const label = mod === null ? partLabel(base) : `${partLabel(base)} × ${partLabel(mod)}`;
  return { name, base, mod, group, label };
}
export const coefLabel = (name: string) => parseCoef(name).label;
export const partName = partLabel;

/** Coefficients are decimal weekly excess return per 1 SD; show basis points. */
export const bps = (v: number, digits = 1) => `${(v * 1e4).toFixed(digits)}`;
