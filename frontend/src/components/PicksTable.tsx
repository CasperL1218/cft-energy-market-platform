import { subsectorColor } from './chartTheme';
import { signedPct } from '../data/format';
import type { FeatureRow, PredictionRow } from '../data/types';

/** Holdings fraction from the spec: equal-weight the top third by score. */
const TOP_FRAC = 1 / 3;

export function latestPicks(predictions: PredictionRow[], features: FeatureRow[]) {
  const week = predictions.reduce((m, r) => (r.week_end > m ? r.week_end : m), '');
  const rows = predictions.filter((r) => r.week_end === week && typeof r.score === 'number');
  const n = Math.max(1, Math.round(rows.length * TOP_FRAC));
  // predictions.csv has no subsector column; take each ticker's latest tag from features.csv.
  const subsectorOf = new Map<string, string>();
  for (const f of features) subsectorOf.set(String(f.ticker), String(f.subsector));
  const picks = [...rows]
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((r) => ({ ticker: String(r.ticker), subsector: subsectorOf.get(String(r.ticker)) ?? '–', score: r.score }));
  return { week, picks, universe: rows.length };
}

export default function PicksTable({ picks }: { picks: ReturnType<typeof latestPicks>['picks'] }) {
  return (
    <table>
      <thead>
        <tr>
          <th className="num">Rank</th>
          <th>Ticker</th>
          <th>Subsector</th>
          <th className="num">Score (predicted excess return)</th>
        </tr>
      </thead>
      <tbody>
        {picks.map((p, i) => (
          <tr key={p.ticker}>
            <td className="num">{i + 1}</td>
            <td>{p.ticker}</td>
            <td>
              <i className="swatch" style={{ background: subsectorColor(p.subsector) }} />
              {p.subsector}
            </td>
            <td className="num">{signedPct(p.score, 2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
