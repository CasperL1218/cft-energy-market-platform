import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Card from '../components/Card';
import PageHeader from '../components/PageHeader';
import { axisProps, color, legendProps, tooltipProps } from '../components/chartTheme';
import { backtest, signals, surpriseScatter } from '../mock/optionB';

const signed = (v: number, digits: number) => (v > 0 ? '+' : '') + v.toFixed(digits);

export default function OptionB() {
  return (
    <div>
      <PageHeader
        title="Option B · Trading signals"
        sources="EIA Weekly Petroleum Status Report, crude and product futures prices, CFTC Commitments of Traders, energy equity prices."
      />
      <div className="grid">
        <Card title="Candidate signals" subtitle="Weekly horizon" wide>
          <table>
            <thead>
              <tr>
                <th>Signal</th>
                <th className="num">Information coefficient</th>
                <th className="num">Hit rate</th>
                <th className="num">Sharpe</th>
              </tr>
            </thead>
            <tbody>
              {signals.map((s) => (
                <tr key={s.name}>
                  <td>{s.name}</td>
                  <td className="num">{signed(s.ic, 3)}</td>
                  <td className="num">{(s.hitRate * 100).toFixed(0)}%</td>
                  <td className="num">{signed(s.sharpe, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Cumulative backtest return" subtitle="Percent · inventory-surprise signal vs buy-and-hold">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={backtest} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={color.grid} vertical={false} />
              <XAxis dataKey="week" {...axisProps} interval={25} />
              <YAxis {...axisProps} unit="%" />
              <Tooltip {...tooltipProps} formatter={(v: number) => `${v}%`} />
              <Legend {...legendProps} />
              <ReferenceLine y={0} stroke={color.axis} />
              <Line dataKey="signal" name="Signal" stroke={color.series1} strokeWidth={2} dot={false} />
              <Line dataKey="buyHold" name="Buy-and-hold" stroke={color.neutral} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Inventory surprise vs next-week return" subtitle="Surprise in million barrels · return in percent">
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid stroke={color.grid} />
              <XAxis type="number" dataKey="surprise" name="Surprise" unit=" mb" {...axisProps} />
              <YAxis type="number" dataKey="nextReturn" name="Next-week return" unit="%" {...axisProps} />
              <ReferenceLine x={0} stroke={color.axis} />
              <ReferenceLine y={0} stroke={color.axis} />
              <Tooltip {...tooltipProps} cursor={{ strokeDasharray: '3 3' }} />
              <Scatter data={surpriseScatter} fill={color.series1} fillOpacity={0.7} />
            </ScatterChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
