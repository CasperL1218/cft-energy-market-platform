import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import FeatureHeatmap from '../components/FeatureHeatmap';
import PageHeader from '../components/PageHeader';
import { axisProps, color, tooltipProps } from '../components/chartTheme';
import { featureLabel, monthYear, pct, pctTick } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { FEATURE_COLUMNS, type FeatureRow } from '../data/types';

const MARKET_FEATURES = [
  { key: 'crude_mom_4w', subtitle: 'Crude (CL=F) return over the past 4 weeks' },
  { key: 'ovx_chg', subtitle: 'Week-over-week change in the oil volatility index' },
  { key: 'spx_ret', subtitle: 'Week-over-week S&P 500 return' },
] as const;

type MarketKey = (typeof MARKET_FEATURES)[number]['key'];
type MarketRow = { week_end: string } & Record<MarketKey, number | null>;

/**
 * Market features repeat on every ticker's row; collapse to one row per week, taking the first
 * non-blank value of each field (a blank on one ticker's row must not blank the whole week).
 * Warm-up weeks stay null, so the line starts where the feature is defined.
 */
function marketSeries(rows: FeatureRow[]): MarketRow[] {
  const byWeek = new Map<string, MarketRow>();
  for (const r of rows) {
    let w = byWeek.get(r.week_end);
    if (!w) byWeek.set(r.week_end, (w = { week_end: r.week_end, crude_mom_4w: null, ovx_chg: null, spx_ret: null }));
    for (const { key } of MARKET_FEATURES) if (w[key] === null && typeof r[key] === 'number') w[key] = r[key];
  }
  return [...byWeek.values()].sort((a, b) => a.week_end.localeCompare(b.week_end));
}

export default function Features() {
  const features = useCsv<FeatureRow>('features.csv', FEATURE_COLUMNS);
  const market = useMemo(() => (features.data ? marketSeries(features.data) : []), [features.data]);

  return (
    <div>
      <PageHeader title="Features" files={['features.csv']}>
        Features as of each Friday close: market-level regime features (the same for every stock), then stock-level features.
      </PageHeader>
      <DataGate states={[features]}>
        {() => (
          <>
          <div className="grid grid-3">
            {MARKET_FEATURES.map((f) => (
              <Card key={f.key} title={featureLabel(f.key)} subtitle={f.subtitle}>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={market} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} syncId="features">
                    <CartesianGrid stroke={color.grid} vertical={false} />
                    <XAxis dataKey="week_end" {...axisProps} minTickGap={40} tickFormatter={monthYear} />
                    <YAxis {...axisProps} width={44} tickFormatter={pctTick} />
                    <ReferenceLine y={0} stroke={color.axis} />
                    <Tooltip {...tooltipProps} formatter={(v: number) => pct(v, 1)} />
                    <Line
                      dataKey={f.key}
                      name={featureLabel(f.key)}
                      stroke={color.series1}
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Card>
            ))}
          </div>
          <div className="grid" style={{ marginTop: 16 }}>
            <Card title="Stock-level features" subtitle="One row per stock, grouped by subsector · one column per week" wide>
              <FeatureHeatmap rows={features.data!} />
            </Card>
          </div>
          </>
        )}
      </DataGate>
    </div>
  );
}
