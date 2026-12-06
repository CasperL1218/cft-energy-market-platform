// Writes synthetic site data into frontend/public/data/ following the data contract in
// CFT_demo_build_plan.md. No dependencies; seeded RNG, so every run gives the same numbers
// (except meta.json's timestamp and the end date, which tracks "today").
//
// The numbers are internally consistent (features and targets come from the simulated prices,
// the backtest comes from the predictions) so the charts look plausible, but they mean nothing.
// The real Python pipeline overwrites these files and sets meta.json "synthetic" to false.
//
// Run: npm run dummy-data   (from frontend/)
// Refuses to overwrite real data (meta.json "synthetic": false) unless run with --force:
//      npm run dummy-data -- --force

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'public', 'data');

// ---------- guard: never overwrite real pipeline output by accident ----------
if (!process.argv.includes('--force') && existsSync(OUT_DIR)) {
  const metaPath = join(OUT_DIR, 'meta.json');
  let meta = null;
  if (existsSync(metaPath)) {
    try {
      meta = JSON.parse(readFileSync(metaPath, 'utf8'));
    } catch {
      meta = null;
    }
  }
  const hasCsv = readdirSync(OUT_DIR).some((f) => f.endsWith('.csv'));
  let reason = null;
  if (meta && meta.synthetic === false) reason = 'meta.json says "synthetic": false (real pipeline output).';
  else if (hasCsv && typeof meta?.synthetic !== 'boolean')
    reason = 'CSV files exist but meta.json is missing or unreadable, so they may be real data.';
  if (reason) {
    console.error(`Refusing to overwrite ${OUT_DIR}\n  ${reason}\n  Re-run with --force to replace it anyway:  npm run dummy-data -- --force`);
    process.exit(1);
  }
}

// ---------- seeded RNG (mulberry32 + Box-Muller) ----------
function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(next(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  };
  return { next, normal };
}
const rng = createRng(20261206);

// ---------- universe (placeholders; task 2 replaces with real XLE holdings) ----------
// 21 names across the five tags used by the real universe; obviously fake tickers.
const SUBSECTORS = {
  upstream: { count: 8, prefix: 'UP', oilBeta: 1.3, vol: 0.026 },
  integrated: { count: 3, prefix: 'IN', oilBeta: 0.8, vol: 0.016 },
  refiner: { count: 3, prefix: 'RF', oilBeta: 0.5, vol: 0.022 },
  midstream: { count: 4, prefix: 'MS', oilBeta: 0.4, vol: 0.014 },
  services: { count: 3, prefix: 'SV', oilBeta: 1.5, vol: 0.03 },
};
const universe = [];
for (const [subsector, cfg] of Object.entries(SUBSECTORS)) {
  for (let i = 1; i <= cfg.count; i++) {
    universe.push({
      ticker: `${cfg.prefix}${String(i).padStart(2, '0')}`,
      subsector,
      oilBeta: cfg.oilBeta * (0.75 + 0.5 * rng.next()),
      mktBeta: 0.7 + 0.6 * rng.next(),
      vol: cfg.vol * (0.8 + 0.4 * rng.next()),
      start: 20 + 130 * rng.next(),
    });
  }
}
// One late listing, like EXE in the real universe (no prices before 2021-02-10).
const LATE = { ticker: 'UP06', listDate: '2021-02-10' };
universe.find((u) => u.ticker === LATE.ticker).listDate = LATE.listDate;
const FEATURES = ['crude_mom_4w', 'ovx_chg', 'spx_ret', 'stock_mom_12w', 'oil_beta'];

// ---------- calendar ----------
const iso = (d) => d.toISOString().slice(0, 10);
// Same span as the real pipeline output, and no hidden warm-up: lookback features are blank for the
// first weeks (4 for crude momentum, 1 for OVX/S&P, 12 for stock momentum, 26 for oil beta), as in
// the real features.csv.
const SIM_START = new Date(Date.UTC(2014, 0, 2));
const OUT_START = '2014-01-01';
const today = new Date();
const END = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
const days = [];
for (let d = new Date(SIM_START); d <= END; d.setUTCDate(d.getUTCDate() + 1)) {
  const dow = d.getUTCDay();
  if (dow !== 0 && dow !== 6) days.push(iso(d)); // weekdays only; no holiday calendar
}

// ---------- daily simulation: crude, S&P, OVX, sector factors, stocks ----------
function oilDrift(date) {
  if (date >= '2020-02-20' && date <= '2020-04-21') return -0.012; // 2020 crash
  if (date >= '2020-05-01' && date <= '2020-12-31') return 0.003; // recovery
  if (date >= '2022-01-01' && date <= '2022-06-10') return 0.003; // 2022 spike
  if (date >= '2022-06-11' && date <= '2022-12-31') return -0.0015;
  return 0.0001;
}
function mktDrift(date) {
  if (date >= '2020-02-20' && date <= '2020-03-23') return -0.012;
  if (date >= '2022-01-01' && date <= '2022-10-12') return -0.0008;
  return 0.0004;
}

const crude = [];
const spx = [];
const ovx = [];
const closes = universe.map(() => []);
let c = 95;
let s = 1830;
let v = 30;
const subFactorVol = { upstream: 0.008, integrated: 0.005, refiner: 0.01, midstream: 0.005, services: 0.011 };
for (const date of days) {
  const stressed = date >= '2020-02-20' && date <= '2020-06-30';
  const oilRet = oilDrift(date) + (stressed ? 0.045 : 0.021) * rng.normal();
  const mktRet = mktDrift(date) + (stressed ? 0.03 : 0.01) * rng.normal();
  c *= 1 + oilRet;
  s *= 1 + mktRet;
  // OVX: mean-reverting, jumps when crude falls.
  const target = stressed ? 90 : 35;
  v = Math.max(15, v + 0.05 * (target - v) - 120 * Math.min(oilRet, 0) * (1 + rng.next()) + 1.2 * rng.normal());
  crude.push(c);
  spx.push(s);
  ovx.push(v);
  const subRet = Object.fromEntries(
    Object.entries(subFactorVol).map(([k, vol]) => [k, vol * rng.normal()]),
  );
  universe.forEach((u, i) => {
    const r = u.oilBeta * oilRet * 0.6 + u.mktBeta * mktRet + subRet[u.subsector] + u.vol * rng.normal();
    const prev = closes[i].length ? closes[i][closes[i].length - 1] : u.start;
    closes[i].push(Math.max(0.5, prev * (1 + r)));
  });
}

// Late listing: no price before the list date (rows stay in prices.csv with a blank close, as in
// the real file).
universe.forEach((u, i) => {
  if (u.listDate) days.forEach((d, k) => d < u.listDate && (closes[i][k] = null));
});

// ---------- weekly (Friday close) series ----------
const weekIdx = days.map((d, i) => i).filter((i) => new Date(days[i] + 'T00:00:00Z').getUTCDay() === 5);
const weeks = weekIdx.map((i) => days[i]);
const wCrude = weekIdx.map((i) => crude[i]);
const wSpx = weekIdx.map((i) => spx[i]);
const wOvx = weekIdx.map((i) => ovx[i]);
const wClose = closes.map((series) => weekIdx.map((i) => series[i]));
/** Simple return over `lag` weeks; null when either end is missing. */
const ret = (arr, t, lag) =>
  t - lag >= 0 && arr[t] != null && arr[t - lag] != null ? arr[t] / arr[t - lag] - 1 : null;

// Next-week return per stock, and the equal-weight basket's next-week return (listed stocks only).
const nextRet = wClose.map((series) => weeks.map((_, t) => (t + 1 < weeks.length ? ret(series, t + 1, 1) : null)));
const basketNext = weeks.map((_, t) => {
  const live = nextRet.map((r) => r[t]).filter((r) => r !== null);
  return live.length ? live.reduce((a, b) => a + b, 0) / live.length : null;
});

/** Slope of y on x over the last `window` weeks; null until the window is full of values. */
function rollingBeta(y, x, t, window) {
  if (t < window) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let k = t - window + 1; k <= t; k++) {
    if (x[k] === null || y[k] === null) return null;
    sx += x[k]; sy += y[k]; sxx += x[k] * x[k]; sxy += x[k] * y[k];
  }
  const n = window;
  return (sxy - (sx * sy) / n) / (sxx - (sx * sx) / n);
}
const crudeWeeklyRet = weeks.map((_, t) => ret(wCrude, t, 1));

// ---------- output helpers ----------
const fmt = (x, digits) => (x === null || x === undefined || Number.isNaN(x) ? '' : Number(x.toFixed(digits)).toString());
function writeCsv(name, header, rows) {
  const body = rows.map((r) => r.join(',')).join('\n');
  writeFileSync(join(OUT_DIR, name), `${header.join(',')}\n${body}\n`);
  console.log(`  ${name.padEnd(18)} ${String(rows.length).padStart(6)} rows`);
}
mkdirSync(OUT_DIR, { recursive: true });
console.log(`Writing synthetic data to ${OUT_DIR}`);

// prices.csv
const priceRows = [];
universe.forEach((u, i) => {
  days.forEach((date, k) => {
    if (date >= OUT_START) priceRows.push([date, u.ticker, u.subsector, fmt(closes[i][k], 2)]);
  });
});
writeCsv('prices.csv', ['date', 'ticker', 'subsector', 'close'], priceRows);

// features.csv  (target = next-week excess return vs equal-weight basket; blank for the latest week)
const featureRows = [];
const excess = universe.map((_, i) =>
  weeks.map((_, t) => (basketNext[t] === null || nextRet[i][t] === null ? null : nextRet[i][t] - basketNext[t])),
);
const outWeeks = weeks.map((_, t) => t).filter((t) => weeks[t] >= OUT_START);
const stockWeeklyRet = wClose.map((series) => weeks.map((_, k) => ret(series, k, 1)));
const listed = (i, t) => wClose[i][t] !== null;
const featureValues = (i, t) => [
  ret(wCrude, t, 4),
  ret(wOvx, t, 1),
  ret(wSpx, t, 1),
  ret(wClose[i], t, 12),
  rollingBeta(stockWeeklyRet[i], crudeWeeklyRet, t, 26),
];
const DIGITS = [5, 5, 5, 5, 4];
for (const t of outWeeks) {
  universe.forEach((u, i) => {
    if (!listed(i, t)) return; // no rows before a stock lists (as for EXE in the real file)
    featureRows.push([weeks[t], u.ticker, u.subsector, ...featureValues(i, t).map((v, k) => fmt(v, DIGITS[k])), fmt(excess[i][t], 5)]);
  });
}
/** Stocks the model can score at week t: listed, with every feature defined. */
const eligible = (t) => universe.map((_, i) => i).filter((i) => listed(i, t) && featureValues(i, t).every((v) => v !== null));
writeCsv('features.csv', ['week_end', 'ticker', 'subsector', ...FEATURES, 'target'], featureRows);

// coefficients.csv  (monthly refits starting two years into the sample)
const PRED_START = '2016-01-01'; // two years of training data before the first prediction
const predWeeks = outWeeks.filter((t) => weeks[t] >= PRED_START);
const refitWeeks = predWeeks.filter((t, k) => k === 0 || weeks[t].slice(0, 7) !== weeks[predWeeks[k - 1]].slice(0, 7));
// Same 20-term shape as the real model: 2 stock-level features, 3 market features × 5 subsectors,
// and 3 market features × oil beta. Names use "<market feature>:<modifier>".
const MARKET = ['crude_mom_4w', 'ovx_chg', 'spx_ret'];
const COEF_NAMES = [
  'stock_mom_12w',
  'oil_beta',
  ...MARKET.flatMap((m) => Object.keys(SUBSECTORS).map((sub) => `${m}:${sub}`)),
  ...MARKET.map((m) => `${m}:oil_beta`),
];
// Long-run means of 5-20 bps (decimal 0.0005-0.002) with a random sign; monthly refits wander around them.
const coefMean = Object.fromEntries(COEF_NAMES.map((n) => [n, (rng.next() < 0.5 ? -1 : 1) * (0.0005 + 0.0015 * rng.next())]));
const coef = { ...coefMean };
const coefRows = [];
for (const t of refitWeeks) {
  for (const n of COEF_NAMES) {
    coef[n] += 0.15 * (coefMean[n] - coef[n]) + 0.00015 * rng.normal();
    coefRows.push([weeks[t], n, fmt(coef[n], 6)]);
  }
}
writeCsv('coefficients.csv', ['refit_date', 'feature', 'coef'], coefRows);

// Scores: a weak signal plus noise, scaled to look like a predicted weekly excess return
// (decimal fraction). Ridge alpha changes the signal strength (used by the grid).
const baseNoise = universe.map(() => weeks.map(() => rng.normal()));
const SIGNAL_BY_ALPHA = { 0.1: 0.004, 1: 0.006, 10: 0.008, 100: 0.005 };
function scoresFor(alpha, t) {
  const k = SIGNAL_BY_ALPHA[alpha];
  return universe.map((_, i) => {
    const sig = excess[i][t] === null ? 0 : excess[i][t] / 0.03; // standardized-ish
    return 0.003 * (k * sig + Math.sqrt(1 - k * k) * baseNoise[i][t]);
  });
}

const BASE = { alpha: 10, top_frac: 0.33, cost_bps: 5 };

// predictions.csv  (base setting; latest week has a score but no realized excess yet)
const predRows = [];
for (const t of predWeeks) {
  const sc = scoresFor(BASE.alpha, t);
  for (const i of eligible(t)) predRows.push([weeks[t], universe[i].ticker, fmt(sc[i], 6), fmt(excess[i][t], 5)]);
}
writeCsv('predictions.csv', ['week_end', 'ticker', 'score', 'realized_excess'], predRows);

// ---------- backtest ----------
// Each week: rank by score, equal-weight the top fraction, earn next-week return,
// subtract turnover * cost (turnover = sum of |weight change|, so a full swap counts 2.0).
function runBacktest({ alpha, top_frac, cost_bps }) {
  let prevW = new Array(universe.length).fill(0);
  let strat = 1, ew = 1, xle = 1;
  const xleRng = createRng(7); // same XLE path for every grid cell
  const rows = [];
  const rets = { strategy: [], equal_weight: [], xle: [] };
  const turnovers = [];
  const tradable = predWeeks.filter((t) => basketNext[t] !== null);
  rows.push([weeks[tradable[0]], 1, 1, 1]);
  for (const t of tradable) {
    const sc = scoresFor(alpha, t);
    const pool = eligible(t);
    const nHold = Math.max(1, Math.round(pool.length * top_frac));
    const picks = pool.sort((a, b) => sc[b] - sc[a]).slice(0, nHold);
    const w = new Array(universe.length).fill(0);
    picks.forEach((i) => (w[i] = 1 / nHold));
    const turnover = w.reduce((acc, wi, i) => acc + Math.abs(wi - prevW[i]), 0);
    prevW = w;
    const gross = w.reduce((acc, wi, i) => acc + wi * nextRet[i][t], 0);
    const rs = gross - turnover * (cost_bps / 1e4);
    const re = basketNext[t];
    const rx = 0.9 * re + 0.004 * xleRng.normal();
    strat *= 1 + rs; ew *= 1 + re; xle *= 1 + rx;
    rets.strategy.push(rs); rets.equal_weight.push(re); rets.xle.push(rx);
    turnovers.push(turnover);
    rows.push([weeks[t + 1], strat, ew, xle]);
  }
  return { rows, rets, avgTurnover: turnovers.reduce((a, b) => a + b, 0) / turnovers.length };
}

function metricsOf(weekly, turnover) {
  const growth = weekly.reduce((g, r) => g * (1 + r), 1);
  const years = weekly.length / 52;
  const mean = weekly.reduce((a, b) => a + b, 0) / weekly.length;
  const sd = Math.sqrt(weekly.reduce((a, r) => a + (r - mean) ** 2, 0) / (weekly.length - 1));
  let peak = 1, g = 1, mdd = 0;
  for (const r of weekly) {
    g *= 1 + r;
    peak = Math.max(peak, g);
    mdd = Math.min(mdd, g / peak - 1);
  }
  return {
    total_return: growth - 1,
    ann_return: growth ** (1 / years) - 1,
    sharpe: (mean / sd) * Math.sqrt(52),
    max_drawdown: mdd,
    turnover,
  };
}

const base = runBacktest(BASE);
writeCsv(
  'backtest.csv',
  ['week_end', 'strategy', 'equal_weight', 'xle'],
  base.rows.map(([d, a, b, x]) => [d, fmt(a, 5), fmt(b, 5), fmt(x, 5)]),
);

const metricCols = ['total_return', 'ann_return', 'sharpe', 'max_drawdown', 'turnover'];
const metricRows = [
  ['strategy', metricsOf(base.rets.strategy, base.avgTurnover)],
  ['equal_weight', metricsOf(base.rets.equal_weight, 0)],
  ['xle', metricsOf(base.rets.xle, 0)],
].map(([name, m]) => [name, ...metricCols.map((k) => fmt(m[k], 4))]);
writeCsv('metrics.csv', ['name', ...metricCols], metricRows);

// grid.csv
const gridRows = [];
for (const alpha of [0.1, 1, 10, 100]) {
  for (const top_frac of [0.2, 0.33, 0.5]) {
    for (const cost_bps of [0, 5, 10]) {
      const bt = runBacktest({ alpha, top_frac, cost_bps });
      const m = metricsOf(bt.rets.strategy, bt.avgTurnover);
      gridRows.push([alpha, top_frac, cost_bps, fmt(m.total_return, 4), fmt(m.sharpe, 4), fmt(m.max_drawdown, 4), fmt(m.turnover, 4)]);
    }
  }
}
writeCsv('grid.csv', ['alpha', 'top_frac', 'cost_bps', 'total_return', 'sharpe', 'max_drawdown', 'turnover'], gridRows);

// meta.json
writeFileSync(
  join(OUT_DIR, 'meta.json'),
  JSON.stringify({ synthetic: true, generated_at: new Date().toISOString() }, null, 2) + '\n',
);
console.log('  meta.json');
