import type { PredictionRow } from './types';

/** Ranks 1..n, ties get the average of the ranks they span. */
function ranks(values: number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(values.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k][1]] = avg;
    i = j + 1;
  }
  return out;
}

function pearson(x: number[], y: number[]): number | null {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

export const spearman = (x: number[], y: number[]) => pearson(ranks(x), ranks(y));

/** Mean of the weekly series with a simple t-stat: mean / (sd / sqrt(n)), no autocorrelation adjustment. */
export function icSummary(ic: { ic: number }[]) {
  const n = ic.length;
  if (n < 2) return null;
  const mean = ic.reduce((a, b) => a + b.ic, 0) / n;
  const sd = Math.sqrt(ic.reduce((a, b) => a + (b.ic - mean) ** 2, 0) / (n - 1));
  return { n, mean, sd, t: sd > 0 ? mean / (sd / Math.sqrt(n)) : 0 };
}

export interface WeeklyIc {
  week_end: string;
  ic: number;
  /** Mean of the last `window` weekly values; null until a full window is available. */
  rolling: number | null;
}

/**
 * Weekly Spearman rank correlation between score and realized_excess across stocks.
 * Rows without realized_excess are dropped; weeks with fewer than 3 usable stocks are skipped.
 */
export function weeklyRankIc(rows: PredictionRow[], window = 26): WeeklyIc[] {
  const byWeek = new Map<string, PredictionRow[]>();
  for (const r of rows) {
    if (typeof r.realized_excess !== 'number' || typeof r.score !== 'number') continue;
    let list = byWeek.get(r.week_end);
    if (!list) byWeek.set(r.week_end, (list = []));
    list.push(r);
  }
  const out: WeeklyIc[] = [];
  for (const week of [...byWeek.keys()].sort()) {
    const list = byWeek.get(week)!;
    if (list.length < 3) continue;
    const ic = spearman(
      list.map((r) => r.score),
      list.map((r) => r.realized_excess as number),
    );
    if (ic !== null) out.push({ week_end: week, ic, rolling: null });
  }
  for (let i = window - 1; i < out.length; i++) {
    let sum = 0;
    for (let k = i - window + 1; k <= i; k++) sum += out[k].ic;
    out[i].rolling = sum / window;
  }
  return out;
}
