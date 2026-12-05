// Option B: trading signals. All values are synthetic.
import { createRng, round } from './rng';

const rng = createRng(202);

export interface SignalRow {
  name: string;
  ic: number;
  hitRate: number;
  sharpe: number;
}

export const signals: SignalRow[] = [
  { name: 'Inventory surprise', ic: 0.071, hitRate: 0.54, sharpe: 0.82 },
  { name: 'Curve slope', ic: 0.048, hitRate: 0.53, sharpe: 0.61 },
  { name: 'Crack spread change', ic: 0.036, hitRate: 0.52, sharpe: 0.44 },
  { name: 'Positioning', ic: -0.022, hitRate: 0.49, sharpe: -0.18 },
];

export interface BacktestPoint {
  week: string;
  signal: number;
  buyHold: number;
}

// Cumulative return (%) of a weekly signal strategy vs buy-and-hold.
export const backtest: BacktestPoint[] = (() => {
  let s = 1;
  let b = 1;
  return Array.from({ length: 104 }, (_, i) => {
    const market = rng.normal() * 0.04;
    s *= 1 + 0.0025 + rng.normal() * 0.025;
    b *= 1 + market;
    return { week: `W${i + 1}`, signal: round((s - 1) * 100, 1), buyHold: round((b - 1) * 100, 1) };
  });
})();

export interface ScatterPoint {
  surprise: number;
  nextReturn: number;
}

// Inventory surprise (million barrels, actual minus expected) vs next-week return (%).
// A build (positive surprise) is given a weak negative relation to returns.
export const surpriseScatter: ScatterPoint[] = Array.from({ length: 120 }, () => {
  const surprise = rng.normal() * 3;
  return { surprise: round(surprise, 2), nextReturn: round(-0.35 * surprise + rng.normal() * 3, 2) };
});
