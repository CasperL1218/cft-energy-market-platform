import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import MetricsTable from '../components/MetricsTable';
import PageHeader from '../components/PageHeader';
import { axisProps, color, legendProps, tooltipProps } from '../components/chartTheme';
import { monthYear, strategyLabel } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { BACKTEST_COLUMNS, METRIC_COLUMNS, type BacktestRow, type MetricRow } from '../data/types';

const SERIES = [
  { key: 'strategy', stroke: color.series1, width: 2.25 },
  { key: 'equal_weight', stroke: color.series2, width: 1.75 },
  { key: 'xle', stroke: color.neutral, width: 1.75 },
] as const;

export default function Backtest() {
  const backtest = useCsv<BacktestRow>('backtest.csv', BACKTEST_COLUMNS);
  const metrics = useCsv<MetricRow>('metrics.csv', METRIC_COLUMNS);

  return (
    <div>
      <PageHeader title="Backtest" files={['backtest.csv', 'metrics.csv']}>
        Weekly rebalance into the top third by predicted score, equal-weight, net of turnover costs, against the
        equal-weight basket and XLE buy-and-hold.
      </PageHeader>
      <div className="grid">
        <Card title="Growth of $1" subtitle="Net of costs · weekly" wide>
          <DataGate states={[backtest]}>
            {() => (
              <ResponsiveContainer width="100%" height={340}>
                <LineChart data={backtest.data!} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={color.grid} vertical={false} />
                  <XAxis dataKey="week_end" {...axisProps} minTickGap={48} tickFormatter={monthYear} />
                  <YAxis {...axisProps} width={48} tickFormatter={(v: number) => `$${v.toFixed(2)}`} />
                  <ReferenceLine y={1} stroke={color.axis} strokeDasharray="3 3" />
                  <Tooltip {...tooltipProps} formatter={(v: number) => `$${v.toFixed(3)}`} />
                  <Legend {...legendProps} />
                  {SERIES.map((s) => (
                    <Line
                      key={s.key}
                      dataKey={s.key}
                      name={strategyLabel(s.key)}
                      stroke={s.stroke}
                      strokeWidth={s.width}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </DataGate>
        </Card>
        <Card title="Performance summary" subtitle="Turnover = average weekly sum of absolute weight changes" wide>
          <DataGate states={[metrics]}>{() => <MetricsTable rows={metrics.data!} />}</DataGate>
        </Card>
      </div>
    </div>
  );
}
