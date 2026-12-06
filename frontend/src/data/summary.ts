// Plain-language findings generated from metrics.csv and the weekly rank-correlation series.
// No numbers are hard-coded: every figure and every verdict comes from the files.
import { num, pct, pp, turnoverPct } from './format';
import type { MetricRow } from './types';

/** Differences smaller than this (annual return) are called "roughly level". */
const LEVEL = 0.005;

export interface IcStats {
  n: number;
  mean: number;
  t: number;
}

export function findings(rows: MetricRow[], ic: IcStats | null): string[] {
  const get = (name: string) => rows.find((r) => r.name === name);
  const s = get('strategy');
  const ew = get('equal_weight');
  const xle = get('xle');
  const gross = get('strategy_gross');
  const out: string[] = [];
  if (!s || !ew) return ['metrics.csv needs both a "strategy" and an "equal_weight" row to summarize the result.'];

  const fig = (m: MetricRow) => `${pct(m.ann_return)} a year (Sharpe ${num(m.sharpe)})`;
  const betterReturn = s.ann_return > ew.ann_return;
  const betterSharpe = s.sharpe > ew.sharpe;
  if (betterReturn && betterSharpe) {
    out.push(`Net of costs, the strategy beat the equal-weight basket: ${fig(s)} against ${fig(ew)}.`);
  } else if (!betterReturn && !betterSharpe) {
    out.push(`Net of costs, the strategy did not beat the equal-weight basket: ${fig(s)} against ${fig(ew)}.`);
  } else {
    out.push(
      `Net of costs, the result against the equal-weight basket is mixed: ${fig(s)} against ${fig(ew)}, ahead on ${
        betterReturn ? 'return' : 'risk-adjusted return'
      } but behind on ${betterReturn ? 'risk-adjusted return' : 'return'}.`,
    );
  }
  if (xle) out.push(`XLE buy-and-hold returned ${fig(xle)}.`);

  if (gross) {
    const d = gross.ann_return - ew.ann_return;
    const vsBasket =
      Math.abs(d) < LEVEL ? 'roughly level with the basket' : d > 0 ? `${pp(d)} a year ahead of the basket` : `${pp(d)} a year behind the basket`;
    const drag = gross.ann_return - s.ann_return;
    out.push(
      `Before costs the strategy returned ${pct(gross.ann_return)} a year, ${vsBasket}; trading costs on an average weekly turnover of ${turnoverPct(
        s.turnover,
      )} take about ${pp(drag)} a year.`,
    );
  }

  if (ic) {
    const significant = Math.abs(ic.t) >= 2;
    const verdict = significant
      ? ic.mean > 0
        ? 'a small positive signal that is statistically distinguishable from zero (|t| ≥ 2)'
        : 'a negative signal that is statistically distinguishable from zero (|t| ≥ 2)'
      : 'not statistically distinguishable from zero (|t| < 2)';
    out.push(
      `The weekly rank correlation between predicted and realized excess returns averaged ${num(ic.mean, 3)} over ${
        ic.n
      } weeks (t = ${num(ic.t, 1)}): ${verdict}.`,
    );
  }
  return out;
}
