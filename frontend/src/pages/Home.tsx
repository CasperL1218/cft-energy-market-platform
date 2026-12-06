import { useMemo } from 'react';
import Card from '../components/Card';
import DataGate from '../components/DataGate';
import MetricsTable from '../components/MetricsTable';
import PageHeader from '../components/PageHeader';
import PicksTable, { latestPicks } from '../components/PicksTable';
import Stat from '../components/Stat';
import { num, pct, sortByPortfolio, strategyLabel, turnoverPct } from '../data/format';
import { useCsv } from '../data/loadCsv';
import { icSummary, weeklyRankIc } from '../data/stats';
import { findings } from '../data/summary';
import {
  FEATURE_COLUMNS,
  METRIC_COLUMNS,
  PREDICTION_COLUMNS,
  type FeatureRow,
  type MetricRow,
  type PredictionRow,
} from '../data/types';

const KEY_ROWS = ['strategy', 'strategy_gross', 'equal_weight', 'xle'];

const LIMITATIONS = [
  "Survivorship bias: today's XLE holdings are applied to past years, so names that left the index or failed are missing.",
  'Small sample: the portfolio holds about 7 names, so single-stock moves drive weekly returns.',
  'CL=F is the front-month futures contract and rolls between expiries; crude values for March-May 2020 are partly roll artifacts (the contract went negative in April 2020).',
  'EXE only enters the universe in 2021, when its price history starts.',
  'No EIA inventory, CFTC positioning or geopolitical features yet; the model only sees crude, OVX and S&P 500 market features plus stock momentum and oil beta.',
];

export default function Home() {
  const metrics = useCsv<MetricRow>('metrics.csv', METRIC_COLUMNS);
  const predictions = useCsv<PredictionRow>('predictions.csv', PREDICTION_COLUMNS);
  const features = useCsv<FeatureRow>('features.csv', FEATURE_COLUMNS);
  // Same weekly series as the Model page's rank-correlation chart.
  const ic = useMemo(() => (predictions.data ? icSummary(weeklyRankIc(predictions.data)) : null), [predictions.data]);

  return (
    <div>
      <PageHeader title="Regime-aware energy stock portfolio" files={['metrics.csv', 'predictions.csv', 'features.csv']} />
      <p className="prose">
        Each week we rank 21 US energy stocks (current XLE holdings, tagged integrated, upstream, refiner, midstream or
        services) by a ridge-regression forecast of their next-week return relative to the equal-weight energy basket.
        The model uses oil-market regime features (crude momentum, OVX change, S&amp;P 500 return) and stock features
        (12-week momentum, rolling oil beta), and is refit monthly on an expanding window so every prediction uses only
        past data. The portfolio holds the top third, equal-weight, rebalances weekly and pays a cost on turnover. The
        question is whether it beats the equal-weight basket and XLE buy-and-hold net of costs.
      </p>

      <div className="grid">
        <Card title="What we found" subtitle="Generated from metrics.csv and predictions.csv" wide>
          <DataGate states={[metrics, predictions]}>
            {() => {
              const rows = metrics.data!;
              const strategy = rows.find((r) => r.name === 'strategy');
              const keyRows = sortByPortfolio(rows.filter((r) => KEY_ROWS.includes(r.name)));
              return (
                <>
                  <div className="prose findings">
                    {findings(rows, ic).map((sentence) => (
                      <p key={sentence}>{sentence}</p>
                    ))}
                  </div>
                  <div className="findings-grid">
                    <table>
                      <thead>
                        <tr>
                          <th>Portfolio</th>
                          <th className="num">Annualized return</th>
                          <th className="num">Sharpe</th>
                        </tr>
                      </thead>
                      <tbody>
                        {keyRows.map((m) => (
                          <tr key={m.name}>
                            <td>{strategyLabel(m.name)}</td>
                            <td className="num">{pct(m.ann_return)}</td>
                            <td className="num">{num(m.sharpe)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="stat-grid">
                      {strategy && (
                        <Stat
                          label="Avg weekly turnover"
                          value={turnoverPct(strategy.turnover)}
                          detail="Strategy; sum of |weight change| per week"
                        />
                      )}
                      {ic && (
                        <Stat
                          label="Mean weekly rank correlation"
                          value={num(ic.mean, 3)}
                          detail={`t = ${num(ic.t, 1)} over ${ic.n} weeks (mean / (sd / √n), no autocorrelation adjustment)`}
                        />
                      )}
                    </div>
                  </div>
                  <h3 className="subhead">Limitations</h3>
                  <ul className="limitations">
                    {LIMITATIONS.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </>
              );
            }}
          </DataGate>
        </Card>

        <Card title="All portfolios" wide>
          <DataGate states={[metrics]}>{() => <MetricsTable rows={metrics.data!} />}</DataGate>
        </Card>

        <DataGate states={[predictions, features]}>
          {() => {
            const { week, picks, universe } = latestPicks(predictions.data!, features.data!);
            return (
              <Card
                title="This week's picks"
                subtitle={`Week ending ${week} · top ${picks.length} of ${universe} by score, held equal-weight next week`}
                wide
              >
                <PicksTable picks={picks} />
              </Card>
            );
          }}
        </DataGate>
      </div>
    </div>
  );
}
