// Row types for the files in public/data/ (the data contract in CFT_demo_build_plan.md).
// Each *_COLUMNS list is checked at load time, so a file with a renamed or missing column
// shows an error naming the file and column instead of rendering an empty chart.
// Blank CSV cells parse as null (papaparse dynamicTyping), hence `number | null` where the
// pipeline can legitimately leave a value empty (e.g. the latest week has no realized target).

export interface PriceRow {
  date: string;
  ticker: string;
  subsector: string;
  close: number | null;
}
export const PRICE_COLUMNS = ['date', 'ticker', 'subsector', 'close'];

export interface FeatureRow {
  week_end: string;
  ticker: string;
  subsector: string;
  crude_mom_4w: number | null;
  ovx_chg: number | null;
  spx_ret: number | null;
  stock_mom_12w: number | null;
  oil_beta: number | null;
  target: number | null;
}
export const FEATURE_COLUMNS = [
  'week_end',
  'ticker',
  'subsector',
  'crude_mom_4w',
  'ovx_chg',
  'spx_ret',
  'stock_mom_12w',
  'oil_beta',
  'target',
];

export interface CoefficientRow {
  refit_date: string;
  feature: string;
  coef: number;
}
export const COEFFICIENT_COLUMNS = ['refit_date', 'feature', 'coef'];

export interface PredictionRow {
  week_end: string;
  ticker: string;
  score: number;
  realized_excess: number | null;
}
export const PREDICTION_COLUMNS = ['week_end', 'ticker', 'score', 'realized_excess'];

/** Growth of $1, net of costs. */
export interface BacktestRow {
  week_end: string;
  strategy: number;
  equal_weight: number;
  xle: number;
}
export const BACKTEST_COLUMNS = ['week_end', 'strategy', 'equal_weight', 'xle'];

/** Returns and drawdown are fractions (0.12 = 12%). Turnover is average weekly sum of |weight change|. */
export interface MetricRow {
  name: string;
  total_return: number;
  ann_return: number;
  sharpe: number;
  max_drawdown: number;
  turnover: number;
}
export const METRIC_COLUMNS = ['name', 'total_return', 'ann_return', 'sharpe', 'max_drawdown', 'turnover'];

export interface GridRow {
  alpha: number;
  top_frac: number;
  cost_bps: number;
  total_return: number;
  sharpe: number;
  max_drawdown: number;
  turnover: number;
}
export const GRID_COLUMNS = ['alpha', 'top_frac', 'cost_bps', 'total_return', 'sharpe', 'max_drawdown', 'turnover'];

export interface Meta {
  synthetic: boolean;
  generated_at?: string;
}
