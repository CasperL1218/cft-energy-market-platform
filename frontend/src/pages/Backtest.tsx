import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import MetricsTable from '../components/MetricsTable';
import PageHeader from '../components/PageHeader';
import { axisProps, color, legendProps, tooltipProps } from '../components/chartTheme';
import { monthYear, pct, strategyLabel } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { BACKTEST_COLUMNS, METRIC_COLUMNS, type BacktestRow, type MetricRow } from '../data/types';

const SERIES = [
  { key: 'strategy', stroke: color.series1, width: 2.25 },
  { key: 'equal_weight', stroke: color.series2, width: 1.75 },
  { key: 'xle', stroke: color.neutral, width: 1.75 },
] as const;

/** Stress years shaded on both charts (2020 oil crash, 2022 energy spike). */
const SHADED_YEARS = ['2020', '2022'];

type SeriesKey = (typeof SERIES)[number]['key'];

/** Drawdown from the running peak, per series (0 at a new high, negative below it). */
function drawdowns(rows: BacktestRow[]) {
  const peak: Record<SeriesKey, number> = { strategy: -Infinity, equal_weight: -Infinity, xle: -Infinity };
  return rows.map((r) => {
    const out: Record<string, number | string> = { week_end: r.week_end };
    for (const { key } of SERIES) {
      const v = r[key];
      if (typeof v !== 'number') continue; // blank cell: leave a gap
      peak[key] = Math.max(peak[key], v);
      out[key] = v / peak[key] - 1;
    }
    return out;
  });
}

/** First and last week of each shaded year that falls inside the data (category x-axis needs real values). */
function yearBands(rows: BacktestRow[]) {
  return SHADED_YEARS.flatMap((year) => {
    const inYear = rows.filter((r) => r.week_end.startsWith(year));
    return inYear.length ? [{ year, x1: inYear[0].week_end, x2: inYear[inYear.length - 1].week_end }] : [];
  });
}

export default function Backtest() {
  const backtest = useCsv<BacktestRow>('backtest.csv', BACKTEST_COLUMNS);
  const metrics = useCsv<MetricRow>('metrics.csv', METRIC_COLUMNS);
  const dd = useMemo(() => (backtest.data ? drawdowns(backtest.data) : []), [backtest.data]);
  const bands = useMemo(() => (backtest.data ? yearBands(backtest.data) : []), [backtest.data]);

  // Recharts only picks up ReferenceArea as a direct child, so build the elements here.
  const shading = (labelPosition: 'insideTopLeft' | 'insideBottomLeft') =>
    bands.map((b) => (
    <ReferenceArea
      key={b.year}
      x1={b.x1}
      x2={b.x2}
      fill={color.band}
      fillOpacity={0.7}
      stroke="none"
      ifOverflow="hidden"
      label={{ value: b.year, position: labelPosition, fill: 'var(--text-muted)', fontSize: 11 }}
    />
    ));
  // Round the drawdown floor down to a 10% step so ticks land on round numbers.
  const ddFloor = Math.floor(Math.min(0, ...dd.flatMap((r) => SERIES.map((s) => r[s.key]).filter((v): v is number => typeof v === 'number'))) * 10) / 10;
  const ddTicks = Array.from({ length: Math.round(-ddFloor * 10) + 1 }, (_, i) => -i / 10).filter(
    (_, i, all) => all.length <= 6 || i % 2 === 0,
  );
  const lines = SERIES.map((s) => (
    <Line
      key={s.key}
      dataKey={s.key}
      name={strategyLabel(s.key)}
      stroke={s.stroke}
      strokeWidth={s.width}
      dot={false}
      isAnimationActive={false}
    />
  ));
  // Whole-dollar ticks from $0 to just above the highest value (every other dollar past $8).
  const growthMax = Math.max(
    1,
    ...(backtest.data ?? []).flatMap((r) => SERIES.map((s) => r[s.key]).filter((v): v is number => typeof v === 'number')),
  );
  const growthTop = Math.ceil(growthMax * 1.05);
  const growthStep = growthTop > 8 ? 2 : 1;
  const growthTicks = Array.from({ length: Math.ceil(growthTop / growthStep) + 1 }, (_, i) => i * growthStep);
  const shadedNote = bands.length ? ` · shaded: ${bands.map((b) => b.year).join(' and ')}` : '';

  return (
    <div>
      <PageHeader title="Backtest" files={['backtest.csv', 'metrics.csv']}>
        Weekly rebalance into the top third by predicted score, equal-weight, net of turnover costs, against the
        equal-weight basket and XLE buy-and-hold.
      </PageHeader>
      <div className="grid">
        <Card title="Growth of $1" subtitle={`Net of costs · weekly${shadedNote}`} wide>
          <DataGate states={[backtest]}>
            {() => (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={backtest.data!} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} syncId="backtest">
                  <CartesianGrid stroke={color.grid} vertical={false} />
                  <XAxis dataKey="week_end" {...axisProps} minTickGap={48} tickFormatter={monthYear} />
                  <YAxis
                    {...axisProps}
                    width={52}
                    domain={[0, growthTicks[growthTicks.length - 1]]}
                    ticks={growthTicks}
                    tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                  />
                  {shading('insideTopLeft')}
                  <ReferenceLine y={1} stroke={color.axis} strokeDasharray="3 3" />
                  <Tooltip {...tooltipProps} formatter={(v: number) => `$${v.toFixed(3)}`} />
                  <Legend {...legendProps} />
                  {lines}
                </LineChart>
              </ResponsiveContainer>
            )}
          </DataGate>
        </Card>
        <Card title="Drawdown" subtitle={`Decline from the previous peak, net of costs${shadedNote}`} wide>
          <DataGate states={[backtest]}>
            {() => (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={dd} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} syncId="backtest">
                  <CartesianGrid stroke={color.grid} vertical={false} />
                  <XAxis dataKey="week_end" {...axisProps} minTickGap={48} tickFormatter={monthYear} />
                  <YAxis {...axisProps} width={52} tickFormatter={(v: number) => pct(v, 0)} domain={[ddFloor, 0]} ticks={ddTicks} interval={0} />
                  {shading('insideBottomLeft')}
                  <ReferenceLine y={0} stroke={color.axis} />
                  <Tooltip {...tooltipProps} formatter={(v: number) => pct(v, 1)} />
                  {lines}
                </LineChart>
              </ResponsiveContainer>
            )}
          </DataGate>
        </Card>
        <Card
          title="Performance summary"
          subtitle={`Turnover = average weekly sum of absolute weight changes${
            metrics.data?.some((m) => m.name === 'strategy_gross') ? ' · the before-costs row has no curve in the chart' : ''
          }`}
          wide
        >
          <DataGate states={[metrics]}>{() => <MetricsTable rows={metrics.data!} />}</DataGate>
        </Card>
      </div>
    </div>
  );
}
