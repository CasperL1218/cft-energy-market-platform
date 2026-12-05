import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import PageHeader from '../components/PageHeader';
import { axisProps, color, legendProps, seriesColor, tooltipProps } from '../components/chartTheme';
import { featureLabel, monthYear } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { COEFFICIENT_COLUMNS, type CoefficientRow } from '../data/types';

function prepare(rows: CoefficientRow[]) {
  const features = [...new Set(rows.map((r) => r.feature))];
  const dates = [...new Set(rows.map((r) => r.refit_date))].sort();
  const latestDate = dates[dates.length - 1];
  const latest = rows
    .filter((r) => r.refit_date === latestDate)
    .map((r) => ({ feature: featureLabel(r.feature), coef: r.coef }))
    .sort((a, b) => b.coef - a.coef);
  const byDate = new Map<string, Record<string, number | string>>(dates.map((d) => [d, { refit_date: d }]));
  for (const r of rows) byDate.get(r.refit_date)![r.feature] = r.coef;
  return { features, latestDate, latest, history: [...byDate.values()] };
}

const fmtCoef = (v: number) => v.toFixed(4);

export default function Model() {
  const coefs = useCsv<CoefficientRow>('coefficients.csv', COEFFICIENT_COLUMNS);
  const prepared = useMemo(() => (coefs.data ? prepare(coefs.data) : null), [coefs.data]);

  return (
    <div>
      <PageHeader title="Model" files={['coefficients.csv']}>
        Walk-forward ridge regression on standardized features, refit monthly on an expanding window. Coefficients are in
        units of weekly excess return per one standard deviation of the feature.
      </PageHeader>
      <DataGate states={[coefs]}>
        {() => {
          const { features, latestDate, latest, history } = prepared!;
          return (
            <div className="grid">
              <Card title="Latest coefficients" subtitle={`Refit of ${latestDate}`}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={latest} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke={color.grid} horizontal={false} />
                    <XAxis type="number" {...axisProps} tickFormatter={fmtCoef} />
                    <YAxis type="category" dataKey="feature" {...axisProps} width={150} />
                    <ReferenceLine x={0} stroke={color.axis} />
                    <Tooltip {...tooltipProps} cursor={{ fill: 'var(--hover)' }} formatter={fmtCoef} />
                    <Bar dataKey="coef" name="Coefficient" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                      {latest.map((d) => (
                        <Cell key={d.feature} fill={d.coef >= 0 ? color.series1 : color.series2} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card title="Coefficients over time" subtitle="One point per monthly refit">
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={history} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={color.grid} vertical={false} />
                    <XAxis dataKey="refit_date" {...axisProps} minTickGap={40} tickFormatter={monthYear} />
                    <YAxis {...axisProps} width={56} tickFormatter={fmtCoef} />
                    <ReferenceLine y={0} stroke={color.axis} />
                    <Tooltip {...tooltipProps} formatter={fmtCoef} />
                    <Legend {...legendProps} />
                    {features.map((f, i) => (
                      <Line
                        key={f}
                        dataKey={f}
                        name={featureLabel(f)}
                        stroke={seriesColor(i)}
                        strokeWidth={1.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </Card>
            </div>
          );
        }}
      </DataGate>
    </div>
  );
}
