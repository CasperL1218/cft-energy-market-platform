import { useMemo, useState } from 'react';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import PageHeader from '../components/PageHeader';
import Stat from '../components/Stat';
import { num, pct, turnoverPct } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { GRID_COLUMNS, METRIC_COLUMNS, type GridRow, type MetricRow } from '../data/types';

type Param = 'alpha' | 'top_frac' | 'cost_bps';
type Selection = Record<Param, number>;

const PARAMS: { key: Param; label: string; fmt: (v: number) => string }[] = [
  { key: 'alpha', label: 'Ridge alpha', fmt: (v) => String(v) },
  { key: 'top_frac', label: 'Top fraction held', fmt: (v) => pct(v, 0) },
  { key: 'cost_bps', label: 'Cost (bps per unit turnover)', fmt: (v) => `${v} bps` },
];

const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

export default function Explore() {
  const grid = useCsv<GridRow>('grid.csv', GRID_COLUMNS);
  const metrics = useCsv<MetricRow>('metrics.csv', METRIC_COLUMNS);
  // Benchmark for comparison, and the backtest length in years (from the strategy row's total vs annualized
  // return) so a grid cell's total return can be annualized over the same window.
  const bench = useMemo(() => {
    const rows = metrics.data ?? [];
    const ew = rows.find((r) => r.name === 'equal_weight') ?? null;
    const s = rows.find((r) => r.name === 'strategy');
    const years =
      s && s.ann_return > -1 && s.ann_return !== 0 && s.total_return > -1
        ? Math.log(1 + s.total_return) / Math.log(1 + s.ann_return)
        : null;
    return { ew, years: years && Number.isFinite(years) && years > 0 ? years : null };
  }, [metrics.data]);
  const options = useMemo(() => {
    const rows = grid.data ?? [];
    const distinct = (k: Param) => [...new Set(rows.map((r) => r[k]))].sort((a, b) => a - b);
    return { alpha: distinct('alpha'), top_frac: distinct('top_frac'), cost_bps: distinct('cost_bps') };
  }, [grid.data]);
  const [picked, setPicked] = useState<Selection | null>(null);

  return (
    <div>
      <PageHeader title="Explore" files={['grid.csv', 'metrics.csv']}>
        How sensitive are the results to the settings? Each combination is a precomputed backtest. This shows
        sensitivity, not the best setting: choosing parameters on the same backtest would overfit.
      </PageHeader>
      <Card title="Parameter sensitivity" subtitle="Strategy metrics for one precomputed setting, net of costs" wide>
        <DataGate states={[grid]}>
          {() => {
            const rows = grid.data!;
            // Default to the middle value of each parameter rather than an extreme (e.g. zero cost).
            const mid = (k: Param) => options[k][Math.floor(options[k].length / 2)];
            const sel: Selection = picked ?? { alpha: mid('alpha'), top_frac: mid('top_frac'), cost_bps: mid('cost_bps') };
            const row = rows.find((r) => PARAMS.every((p) => same(r[p.key], sel[p.key])));
            return (
              <>
                <div className="controls">
                  {PARAMS.map((p) => (
                    <label key={p.key}>
                      <span>{p.label}</span>
                      <select
                        value={String(sel[p.key])}
                        onChange={(e) => setPicked({ ...sel, [p.key]: Number(e.target.value) })}
                      >
                        {options[p.key].map((v) => (
                          <option key={v} value={String(v)}>
                            {p.fmt(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                {row ? (
                  <>
                    <div className="stat-grid">
                      {bench.years && (
                        <Stat
                          label="Annualized return"
                          value={pct((1 + row.total_return) ** (1 / bench.years) - 1)}
                          detail={bench.ew ? `Equal-weight ${pct(bench.ew.ann_return)}` : undefined}
                        />
                      )}
                      <Stat
                        label="Sharpe ratio"
                        value={num(row.sharpe)}
                        detail={bench.ew ? `Equal-weight ${num(bench.ew.sharpe)}` : undefined}
                      />
                      <Stat label="Total return" value={pct(row.total_return)} />
                      <Stat label="Max drawdown" value={pct(row.max_drawdown)} />
                      <Stat label="Avg weekly turnover" value={turnoverPct(row.turnover)} />
                    </div>
                    <p className="compare">
                      {bench.ew
                        ? `Equal-weight basket (metrics.csv): ${pct(bench.ew.ann_return)} a year, Sharpe ${num(bench.ew.sharpe)}.`
                        : 'metrics.csv has no equal_weight row to compare against.'}
                      {bench.years &&
                        ` Annualized return here is the grid's total return spread over the same ${bench.years.toFixed(1)}-year backtest window.`}
                    </p>
                  </>
                ) : (
                  <p className="loading">No precomputed result for this combination.</p>
                )}
              </>
            );
          }}
        </DataGate>
      </Card>
    </div>
  );
}
