// Shared Recharts styling. Colors resolve from CSS variables in styles.css (light + dark).
export const color = {
  series1: 'var(--series-1)',
  series2: 'var(--series-2)',
  series3: 'var(--series-3)',
  series4: 'var(--series-4)',
  series5: 'var(--series-5)',
  neutral: 'var(--series-neutral)',
  band: 'var(--band)',
  grid: 'var(--grid)',
  axis: 'var(--text-muted)',
};

/** Categorical order for multi-series charts. */
export const seriesColors = [color.series1, color.series2, color.series3, color.series4, color.series5];
export const seriesColor = (i: number) => seriesColors[i % seriesColors.length];

// Slots 1-5 of the validated reference palette (light + dark pass the adjacent-pair CVD check).
// No 5-hue set separates every pair for color-blind readers, so charts never rely on subsector
// color alone: each subsector also gets its own panel, a text heading or a text label.
const SUBSECTOR_ORDER = ['upstream', 'refiner', 'integrated', 'midstream', 'services'];
/** Fixed color per subsector (by entity, never by rank); unknown tags get neutral gray. */
export const subsectorColor = (subsector: string) => {
  const i = SUBSECTOR_ORDER.indexOf(subsector);
  return i >= 0 ? seriesColors[i] : color.neutral;
};
export const sortSubsectors = (list: string[]) =>
  [...list].sort((a, b) => {
    const ia = SUBSECTOR_ORDER.indexOf(a);
    const ib = SUBSECTOR_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });

export const axisProps = {
  stroke: color.grid,
  tick: { fill: color.axis, fontSize: 12 },
  tickLine: false,
};

export const tooltipProps = {
  contentStyle: {
    background: 'var(--surface-raised)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    color: 'var(--text-primary)',
    fontSize: 12,
  },
  labelStyle: { color: 'var(--text-secondary)' },
  itemStyle: { color: 'var(--text-primary)' },
};

export const legendProps = {
  wrapperStyle: { fontSize: 12, color: 'var(--text-secondary)' },
  iconType: 'plainline' as const,
};
