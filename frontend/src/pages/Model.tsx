import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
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
import { axisProps, color, legendProps, sortSubsectors, subsectorColor, tooltipProps } from '../components/chartTheme';
import { capitalize, monthYear, num, parseCoef, partName, pct, type CoefGroup } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { weeklyRankIc } from '../data/stats';
import {
  COEFFICIENT_COLUMNS,
  PREDICTION_COLUMNS,
  type CoefficientRow,
  type PredictionRow,
} from '../data/types';

const IC_WINDOW = 26;
const MAX_LINES = 5;
const BPS_UNIT = 'bps of weekly excess return per 1 SD';

// Lines that are not subsectors use palette slots 6-8, so slots 1-5 always mean a subsector here.
const OTHER_LINE_COLORS = ['var(--group-1)', 'var(--group-2)', 'var(--group-3)', color.series4, color.series5];
const otherColor = (i: number) => OTHER_LINE_COLORS[i % OTHER_LINE_COLORS.length];

const GROUP_COLOR: Record<CoefGroup, string> = {
  stock: 'var(--group-1)',
  subsector: 'var(--group-2)',
  feature: 'var(--group-3)',
};

interface LineGroup {
  key: string;
  label: string;
  members: { name: string; label: string; color: string }[];
}

/**
 * Selector groups for the over-time chart, built from whatever names the file has:
 * stock-level terms; one group per stock-feature modifier (e.g. "Market × Oil beta");
 * one group per market feature for the subsector interactions, colored by subsector.
 */
function lineGroups(names: string[]): LineGroup[] {
  const parsed = names.map(parseCoef);
  const groups: LineGroup[] = [];
  const stock = parsed.filter((p) => p.group === 'stock');
  if (stock.length)
    groups.push({
      key: 'stock',
      label: 'Stock-level',
      members: stock.map((p, i) => ({ name: p.name, label: p.label, color: otherColor(i) })),
    });
  for (const mod of [...new Set(parsed.filter((p) => p.group === 'feature').map((p) => p.mod!))]) {
    const members = parsed.filter((p) => p.group === 'feature' && p.mod === mod);
    groups.push({
      key: `feature:${mod}`,
      label: `Market × ${partName(mod)}`,
      members: members.map((p, i) => ({ name: p.name, label: partName(p.base), color: otherColor(i) })),
    });
  }
  for (const base of [...new Set(parsed.filter((p) => p.group === 'subsector').map((p) => p.base))]) {
    const members = parsed.filter((p) => p.group === 'subsector' && p.base === base);
    const order = sortSubsectors(members.map((p) => p.mod!));
    members.sort((a, b) => order.indexOf(a.mod!) - order.indexOf(b.mod!));
    groups.push({
      key: `subsector:${base}`,
      label: `${partName(base)} × subsector`,
      members: members.map((p) => ({ name: p.name, label: capitalize(p.mod!), color: subsectorColor(p.mod!) })),
    });
  }
  return groups;
}

function prepare(rows: CoefficientRow[]) {
  const names = [...new Set(rows.map((r) => r.feature))];
  const dates = [...new Set(rows.map((r) => r.refit_date))].sort();
  const latestDate = dates[dates.length - 1];
  const latest = rows
    .filter((r) => r.refit_date === latestDate && typeof r.coef === 'number')
    .map((r) => {
      const p = parseCoef(r.feature);
      return { name: r.feature, label: p.label, group: p.group, bps: r.coef * 1e4 };
    })
    .sort((a, b) => Math.abs(b.bps) - Math.abs(a.bps));
  const byDate = new Map<string, Record<string, number | string>>(dates.map((d) => [d, { refit_date: d }]));
  for (const r of rows) if (typeof r.coef === 'number') byDate.get(r.refit_date)![r.feature] = r.coef * 1e4;
  const groups = lineGroups(names);
  const featureMods = [...new Set(names.map(parseCoef).filter((p) => p.group === 'feature').map((p) => p.mod!))];
  const groupLabel: Record<CoefGroup, string> = {
    stock: 'Stock-level',
    subsector: 'Market × subsector',
    feature: featureMods.length === 1 ? `Market × ${partName(featureMods[0])}` : 'Market × stock feature',
  };
  const presentGroups = (['stock', 'subsector', 'feature'] as CoefGroup[]).filter((g) => latest.some((d) => d.group === g));
  return { latestDate, latest, history: [...byDate.values()], groups, groupLabel, presentGroups, refits: dates.length };
}

const fmtBps = (v: number) => `${v.toFixed(1)} bps`;

export default function Model() {
  const coefs = useCsv<CoefficientRow>('coefficients.csv', COEFFICIENT_COLUMNS);
  const prepared = useMemo(() => (coefs.data ? prepare(coefs.data) : null), [coefs.data]);
  const predictions = useCsv<PredictionRow>('predictions.csv', PREDICTION_COLUMNS);
  const ic = useMemo(() => (predictions.data ? weeklyRankIc(predictions.data, IC_WINDOW) : []), [predictions.data]);
  const [groupKey, setGroupKey] = useState<string | null>(null);

  return (
    <div>
      <PageHeader title="Model" files={['coefficients.csv', 'predictions.csv']}>
        Walk-forward ridge regression on standardized features, refit monthly on an expanding window. Coefficients are
        shown in basis points of weekly excess return per one standard deviation of the feature.
      </PageHeader>
      <div className="grid">
      <DataGate states={[coefs]}>
        {() => {
          const { latestDate, latest, history, groups, groupLabel, presentGroups, refits } = prepared!;
          const group = groups.find((g) => g.key === groupKey) ?? groups[0];
          const shown = group ? group.members.slice(0, MAX_LINES) : [];
          return (
            <>
              <Card title="Latest coefficients" subtitle={`Refit of ${latestDate} · ${latest.length} terms, largest magnitude first`} wide>
                <div className="legend-row">
                  {presentGroups.map((g) => (
                    <span key={g}>
                      <i className="swatch" style={{ background: GROUP_COLOR[g] }} />
                      {groupLabel[g]}
                    </span>
                  ))}
                </div>
                <ResponsiveContainer width="100%" height={Math.max(160, latest.length * 22 + 50)}>
                  <BarChart data={latest} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 16 }} barCategoryGap={3}>
                    <CartesianGrid stroke={color.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      {...axisProps}
                      tickFormatter={(v: number) => v.toFixed(0)}
                      label={{ value: BPS_UNIT, position: 'insideBottom', offset: -10, fill: 'var(--text-muted)', fontSize: 12 }}
                    />
                    <YAxis type="category" dataKey="label" {...axisProps} width={240} interval={0} />
                    <ReferenceLine x={0} stroke={color.axis} />
                    <Tooltip {...tooltipProps} cursor={{ fill: 'var(--hover)' }} formatter={fmtBps} />
                    <Bar dataKey="bps" name="Coefficient" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                      {latest.map((d) => (
                        <Cell key={d.name} fill={GROUP_COLOR[d.group]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card title="Coefficients over time" subtitle={`One point per monthly refit (${refits} refits)`} wide>
                <div className="seg" role="group" aria-label="Coefficient group">
                  {groups.map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      className="chip"
                      aria-pressed={g.key === group?.key}
                      onClick={() => setGroupKey(g.key)}
                    >
                      {g.label} <span className="chip-count">{g.members.length}</span>
                    </button>
                  ))}
                </div>
                {group && group.members.length > MAX_LINES && (
                  <p className="card-subtitle">
                    Showing the first {MAX_LINES} of {group.members.length} terms in this group.
                  </p>
                )}
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={history} margin={{ top: 8, right: 16, left: 12, bottom: 0 }}>
                    <CartesianGrid stroke={color.grid} vertical={false} />
                    <XAxis dataKey="refit_date" {...axisProps} minTickGap={40} tickFormatter={monthYear} />
                    <YAxis
                      {...axisProps}
                      width={52}
                      tickFormatter={(v: number) => v.toFixed(0)}
                      label={{ value: 'bps per 1 SD', angle: -90, position: 'insideLeft', offset: -4, fill: 'var(--text-muted)', fontSize: 12, style: { textAnchor: 'middle' } }}
                    />
                    <ReferenceLine y={0} stroke={color.axis} />
                    <Tooltip {...tooltipProps} formatter={fmtBps} />
                    <Legend {...legendProps} />
                    {shown.map((m) => (
                      <Line
                        key={m.name}
                        dataKey={m.name}
                        name={m.label}
                        stroke={m.color}
                        strokeWidth={1.75}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </Card>
            </>
          );
        }}
      </DataGate>
      <Card
        title="Weekly rank correlation"
        subtitle={`Spearman correlation across stocks between score and realized excess return, each week · line = ${IC_WINDOW}-week rolling mean`}
        wide
      >
        <DataGate states={[predictions]}>
          {() => {
            if (ic.length === 0) return <p className="loading">No weeks with realized excess returns yet.</p>;
            const mean = ic.reduce((a, b) => a + b.ic, 0) / ic.length;
            const positive = ic.filter((w) => w.ic > 0).length / ic.length;
            return (
              <>
                <p className="card-subtitle">
                  Mean {num(mean, 3)} over {ic.length} weeks · positive in {pct(positive, 0)} of weeks
                </p>
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={ic} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} barCategoryGap={0}>
                    <CartesianGrid stroke={color.grid} vertical={false} />
                    <XAxis dataKey="week_end" {...axisProps} minTickGap={48} tickFormatter={monthYear} />
                    <YAxis {...axisProps} width={44} domain={[-1, 1]} ticks={[-1, -0.5, 0, 0.5, 1]} />
                    <ReferenceLine y={0} stroke={color.axis} />
                    <Tooltip {...tooltipProps} formatter={(v: number) => num(v, 3)} />
                    <Legend {...legendProps} />
                    <Bar dataKey="ic" name="Weekly" fill={color.neutral} fillOpacity={0.55} isAnimationActive={false} />
                    <Line
                      dataKey="rolling"
                      name={`${IC_WINDOW}-week mean`}
                      stroke={color.series1}
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </>
            );
          }}
        </DataGate>
      </Card>
      </div>
    </div>
  );
}
