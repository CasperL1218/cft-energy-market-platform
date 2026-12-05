import { num, pct, sortByPortfolio, strategyLabel, turnoverPct } from '../data/format';
import type { MetricRow } from '../data/types';

export default function MetricsTable({ rows }: { rows: MetricRow[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Portfolio</th>
          <th className="num">Total return</th>
          <th className="num">Annualized</th>
          <th className="num">Sharpe</th>
          <th className="num">Max drawdown</th>
          <th className="num">Avg weekly turnover</th>
        </tr>
      </thead>
      <tbody>
        {sortByPortfolio(rows).map((m) => (
          <tr key={m.name}>
            <td>{strategyLabel(m.name)}</td>
            <td className="num">{pct(m.total_return)}</td>
            <td className="num">{pct(m.ann_return)}</td>
            <td className="num">{num(m.sharpe)}</td>
            <td className="num">{pct(m.max_drawdown)}</td>
            <td className="num">{turnoverPct(m.turnover)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
