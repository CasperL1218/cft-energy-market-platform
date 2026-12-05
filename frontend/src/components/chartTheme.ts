// Shared Recharts styling. Colors resolve from CSS variables in styles.css (light + dark).
export const color = {
  series1: 'var(--series-1)',
  series2: 'var(--series-2)',
  series3: 'var(--series-3)',
  neutral: 'var(--series-neutral)',
  band: 'var(--band)',
  grid: 'var(--grid)',
  axis: 'var(--text-muted)',
};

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
