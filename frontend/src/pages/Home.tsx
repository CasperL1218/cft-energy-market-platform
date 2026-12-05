import Card from '../components/Card';
import DataGate from '../components/DataGate';
import MetricsTable from '../components/MetricsTable';
import PageHeader from '../components/PageHeader';
import PicksTable, { latestPicks } from '../components/PicksTable';
import Stat from '../components/Stat';
import { num, pct } from '../data/format';
import { useCsv } from '../data/loadCsv';
import {
  FEATURE_COLUMNS,
  METRIC_COLUMNS,
  PREDICTION_COLUMNS,
  type FeatureRow,
  type MetricRow,
  type PredictionRow,
} from '../data/types';

export default function Home() {
  const metrics = useCsv<MetricRow>('metrics.csv', METRIC_COLUMNS);
  const predictions = useCsv<PredictionRow>('predictions.csv', PREDICTION_COLUMNS);
  const features = useCsv<FeatureRow>('features.csv', FEATURE_COLUMNS);

  return (
    <div>
      <PageHeader title="Regime-aware energy stock portfolio" files={['metrics.csv', 'predictions.csv', 'features.csv']} />
      <p className="prose">
        Each week we rank 21 US energy stocks (current XLE holdings, tagged integrated, upstream, refiner, midstream or
        services) by a
        ridge-regression forecast of their next-week return relative to the equal-weight energy basket. The model uses
        oil-market regime features (crude momentum, OVX change, S&amp;P 500 return) and stock features (12-week momentum,
        rolling oil beta), and is refit monthly on an expanding window so every prediction uses only past data. The
        portfolio holds the top third, equal-weight, rebalances weekly and pays a cost on turnover. The question is
        whether it beats the equal-weight basket and XLE buy-and-hold net of costs.
      </p>

      <DataGate states={[metrics]}>
        {() => {
          const rows = metrics.data!;
          const s = rows.find((r) => r.name === 'strategy');
          const ew = rows.find((r) => r.name === 'equal_weight');
          const xle = rows.find((r) => r.name === 'xle');
          const vs = (f: (m: MetricRow) => string) => (
            <>
              Equal-weight {ew ? f(ew) : '–'} · XLE {xle ? f(xle) : '–'}
            </>
          );
          return (
            <div className="grid">
              {s && (
                <Card title="Headline results" subtitle="Strategy, net of costs, compared with the benchmarks" wide>
                  <div className="stat-grid">
                    <Stat label="Annualized return" value={pct(s.ann_return)} detail={vs((m) => pct(m.ann_return))} />
                    <Stat label="Sharpe ratio" value={num(s.sharpe)} detail={vs((m) => num(m.sharpe))} />
                    <Stat label="Max drawdown" value={pct(s.max_drawdown)} detail={vs((m) => pct(m.max_drawdown))} />
                    <Stat label="Total return" value={pct(s.total_return)} detail={vs((m) => pct(m.total_return))} />
                  </div>
                </Card>
              )}
              <Card title="All portfolios" wide>
                <MetricsTable rows={rows} />
              </Card>
            </div>
          );
        }}
      </DataGate>

      <div className="grid" style={{ marginTop: 16 }}>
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
