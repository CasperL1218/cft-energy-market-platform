// Row types for the files in public/data/ (the data contract in CFT_demo_build_plan.md,
// "Units and formats"). Keep these comments in sync with that table.
//
// Conventions: returns, changes and drawdowns are decimal fractions (0.05 = 5%); the site formats
// them as percents. Dates are 'YYYY-MM-DD' strings (papaparse leaves them as strings).
// Subsector is a lowercase tag: integrated | upstream | refiner | midstream | services.
// Each *_COLUMNS list is checked at load time, so a file with a renamed or missing column shows an
// error naming the file and column instead of rendering an empty chart. Blank CSV cells parse as
// null (papaparse dynamicTyping), hence `number | null` where a value can legitimately be missing.

export interface PriceRow {
  /** 'YYYY-MM-DD', trading day. */
  date: string;
  ticker: string;
  /** Lowercase subsector tag. */
  subsector: string;
  /** USD per share, adjusted close. */
  close: number | null;
}
export const PRICE_COLUMNS = ['date', 'ticker', 'subsector', 'close'];

export interface FeatureRow {
  /** 'YYYY-MM-DD', the Friday (close) the features are measured at. */
  week_end: string;
  ticker: string;
  subsector: string;
  /** Decimal fraction: CL=F simple return over the last 4 weeks. Same on every row of a week. */
  crude_mom_4w: number | null;
  /** Decimal fraction: 1-week simple change in the OVX level. Same on every row of a week. */
  ovx_chg: number | null;
  /** Decimal fraction: 1-week S&P 500 simple return. Same on every row of a week. */
  spx_ret: number | null;
  /** Decimal fraction: the stock's simple return over the last 12 weeks. */
  stock_mom_12w: number | null;
  /** Unitless: rolling slope of weekly stock return on weekly crude return. */
  oil_beta: number | null;
  /** Decimal fraction: next-week stock return minus equal-weight basket return. Null for the latest week. */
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
  /** 'YYYY-MM-DD', the week_end of the refit. */
  refit_date: string;
  /** A features.csv column name. */
  feature: string;
  /** Decimal weekly excess return per 1 standard deviation of the feature. */
  coef: number;
}
export const COEFFICIENT_COLUMNS = ['refit_date', 'feature', 'coef'];

export interface PredictionRow {
  /** 'YYYY-MM-DD', the Friday the prediction is made at. */
  week_end: string;
  ticker: string;
  /** Decimal fraction: predicted next-week excess return. Only its rank within the week is used. */
  score: number;
  /** Decimal fraction, same definition as FeatureRow.target. Null when not yet known. */
  realized_excess: number | null;
}
export const PREDICTION_COLUMNS = ['week_end', 'ticker', 'score', 'realized_excess'];

export interface BacktestRow {
  /** 'YYYY-MM-DD', Friday the value is measured at. The first row is the start (all 1). */
  week_end: string;
  /** Growth of $1, net of costs (1.25 = +25% since start). Same for the two benchmarks. */
  strategy: number;
  equal_weight: number;
  xle: number;
}
export const BACKTEST_COLUMNS = ['week_end', 'strategy', 'equal_weight', 'xle'];

export interface MetricRow {
  /** 'strategy' | 'equal_weight' | 'xle' (the backtest.csv column names). */
  name: string;
  /** Decimal fraction over the whole backtest. */
  total_return: number;
  /** Decimal fraction per year (geometric). */
  ann_return: number;
  /** Annualized: weekly mean / weekly std × √52, no risk-free rate. */
  sharpe: number;
  /** Decimal fraction, zero or negative (-0.30 = -30%). */
  max_drawdown: number;
  /** Average weekly sum of |weight change| (1.0 = 100%, a full swap is 2.0). 0 for buy-and-hold. */
  turnover: number;
}
export const METRIC_COLUMNS = ['name', 'total_return', 'ann_return', 'sharpe', 'max_drawdown', 'turnover'];

export interface GridRow {
  /** Ridge penalty on standardized features, unitless. */
  alpha: number;
  /** Decimal fraction of the universe held (0.33 = top third). */
  top_frac: number;
  /** Basis points per unit of turnover. */
  cost_bps: number;
  /** As in MetricRow. */
  total_return: number;
  sharpe: number;
  max_drawdown: number;
  turnover: number;
}
export const GRID_COLUMNS = ['alpha', 'top_frac', 'cost_bps', 'total_return', 'sharpe', 'max_drawdown', 'turnover'];

export interface Meta {
  /** true for dummy data, false for pipeline output. Drives the SYNTHETIC DATA badge. */
  synthetic: boolean;
  /** ISO 8601 UTC timestamp. */
  generated_at?: string;
}
