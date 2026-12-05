import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Card from '../components/Card';
import PageHeader from '../components/PageHeader';
import { axisProps, color, legendProps, tooltipProps } from '../components/chartTheme';
import { drivers, forecastError, inventory } from '../mock/optionA';

export default function OptionA() {
  return (
    <div>
      <PageHeader
        title="Option A · Fundamentals forecasting"
        sources="EIA Weekly Petroleum Status Report (inventories, refinery runs, imports), weekly rig counts."
      />
      <div className="grid">
        <Card title="Weekly US crude inventory" subtitle="Million barrels · actual vs forecast, shaded seasonal range" wide>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={inventory} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={color.grid} vertical={false} />
              <XAxis dataKey="week" {...axisProps} interval={7} />
              <YAxis {...axisProps} domain={['dataMin - 5', 'dataMax + 5']} tickFormatter={(v: number) => v.toFixed(0)} />
              <Tooltip {...tooltipProps} />
              <Legend {...legendProps} />
              <Area
                dataKey="seasonalRange"
                name="Seasonal range"
                stroke="none"
                fill={color.band}
                fillOpacity={1}
                isAnimationActive={false}
              />
              <Line dataKey="actual" name="Actual" stroke={color.series1} strokeWidth={2} dot={false} />
              <Line
                dataKey="forecast"
                name="Forecast"
                stroke={color.series2}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Forecast error by horizon" subtitle="Mean absolute error, million barrels · lower is better">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={forecastError} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={color.grid} vertical={false} />
              <XAxis dataKey="horizon" {...axisProps} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipProps} cursor={{ fill: 'var(--hover)' }} />
              <Legend {...legendProps} iconType="square" />
              <Bar dataKey="model" name="Our model" fill={color.series1} radius={[4, 4, 0, 0]} />
              <Bar dataKey="baseline" name="Seasonal baseline" fill={color.neutral} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Candidate drivers" subtitle="Made-up relative importance">
          <table>
            <thead>
              <tr>
                <th>Driver</th>
                <th>Description</th>
                <th className="num">Importance</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => (
                <tr key={d.name}>
                  <td>{d.name}</td>
                  <td className="muted">{d.description}</td>
                  <td className="num">
                    <span className="meter">
                      <span className="meter-fill" style={{ width: `${d.importance * 250}%` }} />
                    </span>
                    {d.importance.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
