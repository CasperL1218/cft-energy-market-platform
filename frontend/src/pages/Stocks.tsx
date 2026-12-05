import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TooltipProps } from 'recharts';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import PageHeader from '../components/PageHeader';
import { axisProps, color, sortSubsectors, subsectorColor } from '../components/chartTheme';
import { capitalize, monthYear } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { PRICE_COLUMNS, type PriceRow } from '../data/types';

type ChartRow = { date: string } & Record<string, number | string>;

/** Monday of the ISO week, as a sortable key. */
const weekKey = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/**
 * Wide table of prices rebased to 100 at each ticker's first close, sampled at the last trading
 * day of each week (daily points for ~20 tickers over 8 years would make the charts sluggish).
 */
function prepare(rows: PriceRow[]) {
  const subsectorOf = new Map<string, string>();
  const byDate = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (r.close === null || typeof r.close !== 'number') continue;
    const ticker = String(r.ticker);
    subsectorOf.set(ticker, String(r.subsector));
    let day = byDate.get(String(r.date));
    if (!day) byDate.set(String(r.date), (day = new Map()));
    day.set(ticker, r.close);
  }
  const dates = [...byDate.keys()].sort();
  const base = new Map<string, number>();
  for (const d of dates) {
    for (const [t, c] of byDate.get(d)!) if (!base.has(t) && c > 0) base.set(t, c);
  }
  const data: ChartRow[] = [];
  let min = 100;
  let max = 100;
  dates.forEach((d, i) => {
    if (i < dates.length - 1 && weekKey(dates[i + 1]) === weekKey(d)) return; // not the week's last day
    const row: ChartRow = { date: d };
    for (const [t, c] of byDate.get(d)!) {
      const v = Math.round((c / base.get(t)!) * 1000) / 10;
      row[t] = v;
      if (v > max) max = v;
      if (v > 0 && v < min) min = v;
    }
    data.push(row);
  });
  const tickers = [...subsectorOf.keys()].sort();
  const subsectors = sortSubsectors([...new Set(subsectorOf.values())]);
  // Shared log y-axis across panels so subsectors stay comparable and one big winner does not
  // flatten everything else. Ticks at powers of two around the 100 base.
  const lo = 100 * 2 ** Math.floor(Math.log2(min / 100));
  const hi = 100 * 2 ** Math.ceil(Math.log2(max / 100));
  const ticks: number[] = [];
  for (let t = lo; t <= hi * 1.0001; t *= 2) ticks.push(Math.round(t * 100) / 100);
  return { data, tickers, subsectorOf, subsectors, yDomain: [lo, hi] as [number, number], ticks };
}

function PriceTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const items = [...payload].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0));
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      <div className="chart-tooltip-grid">
        {items.map((p) => (
          <span key={String(p.dataKey)}>
            {p.dataKey} <b>{Number(p.value).toFixed(0)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Stocks() {
  const prices = useCsv<PriceRow>('prices.csv', PRICE_COLUMNS);
  const prepared = useMemo(() => (prices.data ? prepare(prices.data) : null), [prices.data]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const toggle = (s: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });

  return (
    <div>
      <PageHeader title="Stocks" files={['prices.csv']}>
        The universe, one panel per subsector. Weekly close, rebased to 100 at each stock's first valid close (late listings start
        later), on a shared
        log scale.
      </PageHeader>
      <DataGate states={[prices]}>
        {() => {
          const { data, tickers, subsectorOf, subsectors, yDomain, ticks } = prepared!;
          const shown = subsectors.filter((s) => !hidden.has(s));
          return (
            <>
              <div className="chips" role="group" aria-label="Filter by subsector">
                {subsectors.map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={!hidden.has(s)} onClick={() => toggle(s)}>
                    <i className="swatch" style={{ background: subsectorColor(s) }} />
                    {s} <span className="chip-count">{tickers.filter((t) => subsectorOf.get(t) === s).length}</span>
                  </button>
                ))}
              </div>
              {shown.length === 0 ? (
                <p className="loading">Select at least one subsector.</p>
              ) : (
                <div className="grid">
                  {shown.map((s) => {
                    const members = tickers.filter((t) => subsectorOf.get(t) === s);
                    return (
                      <Card key={s} title={capitalize(s)} subtitle={members.join(' · ')}>
                        <ResponsiveContainer width="100%" height={220}>
                          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} syncId="stocks">
                            <CartesianGrid stroke={color.grid} vertical={false} />
                            <XAxis dataKey="date" {...axisProps} minTickGap={48} tickFormatter={monthYear} />
                            <YAxis
                              {...axisProps}
                              width={40}
                              scale="log"
                              domain={yDomain}
                              ticks={ticks}
                              allowDataOverflow
                              tickFormatter={(v: number) => (v >= 10 ? v.toFixed(0) : v.toFixed(1))}
                            />
                            <ReferenceLine y={100} stroke={color.axis} strokeDasharray="3 3" />
                            <Tooltip content={<PriceTooltip />} />
                            {members.map((t) => (
                              <Line
                                key={t}
                                dataKey={t}
                                name={t}
                                stroke={subsectorColor(s)}
                                strokeWidth={1.5}
                                strokeOpacity={0.85}
                                dot={false}
                                connectNulls
                                isAnimationActive={false}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          );
        }}
      </DataGate>
    </div>
  );
}
