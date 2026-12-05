import {
  Area,
  AreaChart,
  CartesianGrid,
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
import PageHeader from '../components/PageHeader';
import { axisProps, color, legendProps, tooltipProps } from '../components/chartTheme';
import { alerts, crackSpread, futuresCurve, pipelines, positioning } from '../mock/optionC';
import type { PipelineStatus } from '../mock/optionC';

const statusLabel: Record<PipelineStatus, string> = {
  ok: '✓ Up to date',
  delayed: '! Delayed',
  failed: '✕ Failed',
};

export default function OptionC() {
  return (
    <div>
      <PageHeader
        title="Option C · Data platform / dashboard"
        sources="EIA Weekly Petroleum Status Report, crude and product futures prices, CFTC Commitments of Traders, weekly rig counts."
      />
      <div className="grid">
        <Card title="Futures curve" subtitle="$/bbl by contract month · two example shapes">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={futuresCurve} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={color.grid} vertical={false} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis {...axisProps} domain={['dataMin - 3', 'dataMax + 3']} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
              <Tooltip {...tooltipProps} formatter={(v: number) => `$${v.toFixed(2)}`} />
              <Legend {...legendProps} />
              <Line dataKey="backwardation" name="Backwardation" stroke={color.series1} strokeWidth={2} dot={{ r: 3 }} />
              <Line dataKey="contango" name="Contango" stroke={color.series2} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Crack spread" subtitle="3-2-1 style, $/bbl, weekly">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={crackSpread} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={color.grid} vertical={false} />
              <XAxis dataKey="week" {...axisProps} interval={12} />
              <YAxis {...axisProps} tickFormatter={(v: number) => `$${v}`} />
              <Tooltip {...tooltipProps} formatter={(v: number) => `$${v.toFixed(2)}`} />
              <Line dataKey="crack" name="Crack spread" stroke={color.series1} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Speculative positioning" subtitle="Managed-money net long, thousand contracts (CFTC-style)" wide>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={positioning} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={color.grid} vertical={false} />
              <XAxis dataKey="week" {...axisProps} interval={7} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipProps} formatter={(v: number) => `${v}k`} />
              <ReferenceLine y={0} stroke={color.axis} />
              <Area
                dataKey="netLong"
                name="Net long"
                stroke={color.series1}
                strokeWidth={2}
                fill={color.series1}
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Data pipelines" wide>
          <table>
            <thead>
              <tr>
                <th>Pipeline</th>
                <th>Source</th>
                <th>Refresh</th>
                <th>Last updated</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pipelines.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td className="muted">{p.source}</td>
                  <td>{p.frequency}</td>
                  <td>{p.lastUpdated}</td>
                  <td>
                    <span className={`status status-${p.status}`}>{statusLabel[p.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Example alerts" wide>
          <ul className="alerts">
            {alerts.map((a) => (
              <li key={a.text} className={`alert alert-${a.severity}`}>
                <span className="alert-tag">{a.severity === 'warning' ? '! Warning' : 'i Info'}</span>
                {a.text}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
