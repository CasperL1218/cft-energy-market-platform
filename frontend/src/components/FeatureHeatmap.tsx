import { Fragment, useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import { sortSubsectors, subsectorColor } from './chartTheme';
import { capitalize, featureLabel, num, signedPct } from '../data/format';
import type { FeatureRow } from '../data/types';

const WEEKS = 104;

type StockFeature = 'stock_mom_12w' | 'oil_beta';

const SCALES: Record<StockFeature, { kind: 'diverging' | 'sequential'; fmt: (v: number) => string; note: string }> = {
  stock_mom_12w: {
    kind: 'diverging',
    fmt: (v) => signedPct(v, 1),
    note: 'Blue = positive, red = negative, gray = flat. Clipped at the 95th percentile of |value|.',
  },
  oil_beta: {
    kind: 'sequential',
    fmt: (v) => num(v, 2),
    note: 'Higher = more sensitive to crude (see the bar for the color direction). Scaled between the 5th and 95th percentiles.',
  },
};

const quantile = (sorted: number[], q: number) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))] : 0;

const mix = (a: string, b: string, t: number) =>
  `color-mix(in oklab, var(${a}) ${(Math.max(0, Math.min(1, t)) * 100).toFixed(1)}%, var(${b}))`;

function prepare(rows: FeatureRow[], feature: StockFeature) {
  const weeks = [...new Set(rows.map((r) => r.week_end))].sort().slice(-WEEKS);
  const weekSet = new Set(weeks);
  const value = new Map<string, number>();
  const subsectorOf = new Map<string, string>();
  for (const r of rows) {
    subsectorOf.set(String(r.ticker), String(r.subsector));
    const v = r[feature];
    if (weekSet.has(r.week_end) && typeof v === 'number') value.set(`${r.ticker}|${r.week_end}`, v);
  }
  const groups = sortSubsectors([...new Set(subsectorOf.values())]).map((s) => ({
    subsector: s,
    tickers: [...subsectorOf.keys()].filter((t) => subsectorOf.get(t) === s).sort(),
  }));
  const vals = [...value.values()].sort((a, b) => a - b);
  const scale = SCALES[feature];
  let colorOf: (v: number) => string;
  let legend: { gradient: string; lo: string; mid?: string; hi: string };
  if (scale.kind === 'diverging') {
    const lim = quantile(vals.map(Math.abs).sort((a, b) => a - b), 0.95) || 1;
    colorOf = (v) => (v >= 0 ? mix('--div-pos', '--div-mid', v / lim) : mix('--div-neg', '--div-mid', -v / lim));
    legend = {
      gradient: 'linear-gradient(to right, var(--div-neg), var(--div-mid), var(--div-pos))',
      lo: scale.fmt(-lim),
      mid: scale.fmt(0),
      hi: scale.fmt(lim),
    };
  } else {
    const lo = quantile(vals, 0.05);
    const hi = quantile(vals, 0.95);
    const span = hi - lo || 1;
    colorOf = (v) => mix('--seq-hi', '--seq-lo', (v - lo) / span);
    legend = { gradient: 'linear-gradient(to right, var(--seq-lo), var(--seq-hi))', lo: scale.fmt(lo), hi: scale.fmt(hi) };
  }
  // Column labels at the first week of each quarter.
  const ticks = weeks
    .map((w, i) => ({ w, i }))
    .filter(({ w, i }) => i > 0 && w.slice(5, 7) !== weeks[i - 1].slice(5, 7) && ['01', '04', '07', '10'].includes(w.slice(5, 7)));
  return { weeks, value, groups, colorOf, legend, ticks };
}

export default function FeatureHeatmap({ rows }: { rows: FeatureRow[] }) {
  const [feature, setFeature] = useState<StockFeature>('stock_mom_12w');
  const [hover, setHover] = useState<string | null>(null);
  const { weeks, value, groups, colorOf, legend, ticks } = useMemo(() => prepare(rows, feature), [rows, feature]);
  const scale = SCALES[feature];

  // One handler on the grid instead of one per cell.
  const onOver = (e: MouseEvent<HTMLDivElement>) => {
    const key = (e.target as HTMLElement).dataset?.key;
    setHover(key ?? null);
  };
  const [hTicker, hWeek] = hover ? hover.split('|') : [];
  const hValue = hover ? value.get(hover) : undefined;

  return (
    <>
      <div className="seg" role="group" aria-label="Feature">
        {(Object.keys(SCALES) as StockFeature[]).map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={feature === f} onClick={() => setFeature(f)}>
            {featureLabel(f)}
          </button>
        ))}
      </div>
      <div className="heat-readout" aria-live="polite">
        {hover
          ? `${hTicker} · week ending ${hWeek} · ${hValue === undefined ? 'no value (not listed yet, or still in the warm-up window)' : scale.fmt(hValue)}`
          : `Hover a cell for its value. Last ${weeks.length} weeks, ${weeks[0]} to ${weeks[weeks.length - 1]}.`}
      </div>
      <div className="heat-scroll">
        <div
          className="heatmap"
          style={{ gridTemplateColumns: `56px repeat(${weeks.length}, minmax(0, 1fr))` }}
          onMouseOver={onOver}
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label={`Heatmap of ${featureLabel(feature)} by stock and week`}
        >
          {groups.map((g) => (
            <Fragment key={g.subsector}>
              <div className="heat-group">
                <i className="swatch" style={{ background: subsectorColor(g.subsector) }} />
                {capitalize(g.subsector)}
              </div>
              {g.tickers.map((t) => (
                <Fragment key={t}>
                  <div className="heat-label">{t}</div>
                  {weeks.map((w) => {
                    const key = `${t}|${w}`;
                    const v = value.get(key);
                    return v === undefined ? (
                      <div key={w} className="heat-cell missing" data-key={key} />
                    ) : (
                      <div key={w} className="heat-cell" data-key={key} style={{ background: colorOf(v) }} />
                    );
                  })}
                </Fragment>
              ))}
            </Fragment>
          ))}
          {ticks.map(({ w, i }) => (
            <div key={w} className="heat-axis" style={{ gridColumn: `${i + 2} / span 1` }}>
              {new Date(`${w}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })}
            </div>
          ))}
        </div>
      </div>
      <div className="heat-legend">
        <span className="heat-cell missing heat-legend-missing" /> <span>no value ·</span>
        <span>{legend.lo}</span>
        <span className="heat-legend-bar" style={{ background: legend.gradient }} />
        <span>{legend.hi}</span>
        <span>· {scale.note}</span>
      </div>
    </>
  );
}
