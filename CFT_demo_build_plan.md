# CFT Oil Market Project: Demo Build Plan

Demo date: Sun Dec 6, 2026. Build incrementally. Every step must leave the site in a demo-able state.

## Context

We build a weekly-rebalanced portfolio of US energy stocks (XLE holdings) that tilts toward names best positioned given the current oil-market regime, and test whether it beats the equal-weight energy basket net of costs. The full spec is in the "MVP Spec" Google Doc (Nov 4). This plan is the minimal subset needed for tomorrow.

### Fixed design choices (from the spec)

- Target: each stock's next-week return minus the equal-weight energy basket's next-week return (excess return).
- Universe: the 21 current XLE equity holdings (checked Dec 5, 2026), each tagged integrated, upstream, refiner, midstream or services. These five tags are used everywhere, including the subsector dummies and interactions in the model matrix.
- Frequency: weekly, features as of Friday close, target is the following week.
- Portfolio: long-only, equal-weight the top third by predicted score.
- Costs: 5-10 bps per unit of turnover.
- Model: ridge regression, walk-forward (expanding window, monthly refit). LightGBM is out of scope for the demo.
- Benchmarks: equal-weight basket, XLE buy-and-hold. Momentum-only is optional.

### Architecture

- A Python pipeline (offline) writes static files for the site into `frontend/public/data/`.
- Raw inputs (e.g. `data/yf_prices.csv`) stay in the root `data/` folder. The site never reads them.
- The website only renders the files in `frontend/public/data/`. It does no heavy compute.
- The site fetches each file as `import.meta.env.BASE_URL + 'data/<file>'` (never an absolute `/data/...`), because Vite uses `base: './'` and the app uses `HashRouter`.
- Until the pipeline exists, `npm run dummy-data` (in `frontend/`) fills these files with synthetic numbers and writes `meta.json` with `"synthetic": true`. The site shows a "SYNTHETIC DATA" badge while that flag is set. The pipeline should write `meta.json` with `"synthetic": false`.
- Each tab reads one or two files. This is the data contract. Paths below are relative to `frontend/public/`.

| Tab | File(s) | Columns |
| :- | :- | :- |
| Stocks | `data/prices.csv` | date, ticker, subsector, close |
| Features | `data/features.csv` | week_end, ticker, subsector, crude_mom_4w, ovx_chg, spx_ret, stock_mom_12w, oil_beta, target |
| Model | `data/coefficients.csv`, `data/predictions.csv` | refit_date, feature, coef ; week_end, ticker, score, realized_excess |
| Backtest | `data/backtest.csv`, `data/metrics.csv` | week_end, strategy, equal_weight, xle (net growth of $1) ; name, total_return, ann_return, sharpe, max_drawdown, turnover |
| Explore (bonus) | `data/grid.csv` | alpha, top_frac, cost_bps, total_return, sharpe, max_drawdown, turnover |
| All (header badge) | `data/meta.json` | `{"synthetic": true/false, "generated_at": "<ISO timestamp>"}` |

#### Units and formats

General rules: CSV with a header row, comma-separated, `.` decimal point, no thousands separators, no `%` signs. All returns, changes and drawdowns are **decimal fractions** (`0.05` = 5%, `-0.25` = -25%); the site does the percent formatting. Dates are `YYYY-MM-DD` with no time part. Blank cell = missing value. Subsector is one of `integrated`, `upstream`, `refiner`, `midstream`, `services` (lowercase).

| File | Column | Units / format |
| :- | :- | :- |
| prices.csv | date | `YYYY-MM-DD`, trading day |
| | ticker | text, e.g. `XOM` |
| | subsector | lowercase tag (see above) |
| | close | USD per share, adjusted close |
| features.csv | week_end | `YYYY-MM-DD`, the Friday the features are measured at (close) |
| | ticker, subsector | as in prices.csv |
| | crude_mom_4w | decimal fraction, CL=F simple return over the last 4 weeks |
| | ovx_chg | decimal fraction, 1-week simple change in the OVX level |
| | spx_ret | decimal fraction, 1-week S&P 500 simple return |
| | stock_mom_12w | decimal fraction, the stock's simple return over the last 12 weeks |
| | oil_beta | unitless, rolling regression slope of weekly stock return on weekly crude return (dummy data: 26 weeks) |
| | target | decimal fraction, next-week stock return minus next-week equal-weight basket return; blank for the latest week |
| coefficients.csv | refit_date | `YYYY-MM-DD`, the week_end of the refit |
| | feature | a stock-level feature (`stock_mom_12w`, `oil_beta`) or an interaction `<market feature>:<modifier>`, where the modifier is a subsector tag (`crude_mom_4w:upstream`) or a stock feature (`crude_mom_4w:oil_beta`); the real model has 20 terms |
| | coef | decimal weekly excess return per 1 standard deviation of the feature (features standardized in each training window); typically 0.0005-0.003, shown on the site in bps |
| predictions.csv | week_end | `YYYY-MM-DD`, Friday the prediction is made at |
| | ticker | as in prices.csv |
| | score | decimal fraction, predicted next-week excess return; only its rank within the week is used |
| | realized_excess | decimal fraction, same definition as `target`; blank when not yet known |
| backtest.csv | week_end | `YYYY-MM-DD`, Friday the value is measured at; first row is the start (all `1`) |
| | strategy, equal_weight, xle | growth of $1, net of costs (`1.25` = +25% since start) |
| metrics.csv | name | `strategy`, `equal_weight`, `xle` (the backtest.csv columns), plus optional `strategy_gross` (strategy before costs; no backtest.csv column) |
| | total_return | decimal fraction over the whole backtest |
| | ann_return | decimal fraction per year (geometric) |
| | sharpe | annualized, weekly mean / weekly std × √52, no risk-free rate |
| | max_drawdown | decimal fraction, zero or negative (`-0.30` = -30%) |
| | turnover | average weekly sum of absolute weight changes (`1.0` = 100%, a full swap is `2.0`); `0` for buy-and-hold |
| grid.csv | alpha | ridge penalty on standardized features, unitless |
| | top_frac | decimal fraction of the universe held (`0.33` = top third) |
| | cost_bps | basis points per unit of turnover (integer) |
| | total_return, sharpe, max_drawdown, turnover | as in metrics.csv |
| meta.json | synthetic | `true` for dummy data, `false` for pipeline output |
| | generated_at | ISO 8601 UTC timestamp, e.g. `2026-12-05T22:54:45Z` |

## Priority

Tasks 1-6 are the demo. Do them in order. Stop there if time runs short. Tasks 7-9 are bonus and polish.

## Tasks

### 1. Site shell with dummy data

- Build the tabs: Features, Stocks, Model, Backtest, and Explore (optional).
- Each tab reads its file from `frontend/public/data/` (see the data contract). Fill the files with fake numbers.
- Done when: every tab renders at least one chart from its dummy file, and swapping a file for real data needs no code change.

### 2. Stock universe and prices

- Hardcode the 21 XLE equity tickers with subsector tags (integrated / upstream / refiner / midstream / services), in `pipeline/universe.py`.
- Pull daily prices from 2014-01-01 with yfinance (so walk-forward predictions start around 2018 and the test window includes 2020 and 2022). Save `frontend/public/data/prices.csv`.
- Done when: the Stocks tab shows normalized prices colored by subsector.

### 3. Market features (Stage 1 only)

- Pull crude (`CL=F`), OVX (`^OVX`) and the S&P 500 (`^GSPC`), resampled to Friday close. The existing `data_collection.ipynb` already pulls these three.
- Compute: crude 4-week momentum, OVX change, S&P return.
- Compute per stock: 12-week momentum and rolling oil beta. Add the subsector label.
- Use simple returns, not log returns. `CL=F` was negative in April 2020.
- Skip futures curve slope. yfinance only gives the front-month contract.

### 4. Panel and target

- Build one row per stock per week. Features are as of Friday *t*. The target is next-week excess return versus the equal-weight average.
- Save `frontend/public/data/features.csv`.
- Check the time shift carefully. This is the leakage risk.
- Done when: the Features tab shows time series (market features) and a heatmap (stock-level features) from real data.

### 5. Walk-forward ridge

- Standardize features. Train on an expanding window. Refit monthly. Start predicting after about 2-3 years of data.
- Save every refit's coefficients and every week's predictions.
- Done when: the Model tab shows the latest coefficients as a bar chart, coefficients over time, and weekly rank correlation (predictions vs realized excess return).

### 6. Backtest and benchmarks

- Each week: rank by predicted score, pick the top third, equal-weight, take the next-week return, subtract `turnover * cost_bps`, then compound.
- Run the same code for the equal-weight basket and XLE.
- Output the growth of $1, a drawdown series and a metrics table (total return, annualized return, Sharpe, max drawdown, turnover).
- Done when: the Backtest tab shows all lines, net of costs, with 2020 and 2022 shaded.

### 7. Hyperparameter grid (bonus)

- Precompute metrics over ridge alpha, top fraction and cost bps. Save `frontend/public/data/grid.csv`.
- Explore tab: a dropdown or slider that picks a precomputed result and updates the backtest chart.
- Present it as sensitivity, not as "the best setting". Tuning on the same backtest is overfitting.

### 8. Stretch (in this order)

1. "This week's picks" table (latest scores and selected stocks).
2. Feature-group ablation (add fundamentals, then geopolitical, then market features one at a time).
3. EIA crude inventory z-score vs the 5-year seasonal average (FRED mirrors the weekly crude stocks series; check whether a key is needed). Needs history back to about 2014.

### 9. Rehearsal and polish

- Add a limitations note: survivorship bias (today's XLE holdings applied to the past), small sample (about 7-8 stocks held), and the chance that the strategy is just a high-beta or subsector tilt.
- Run the site from a clean checkout on the demo machine.
- Keep screenshots of each tab as a fallback.

## Known pitfalls

- Leakage: features must only use data available by Friday close. Check the shift in task 4 and the training window in task 5.
- `CL=F` negative price in April 2020 breaks log returns and momentum.
- Some tickers may not have history back to 2018. Handle missing rows rather than dropping the whole week.
- Standardize features inside each training window, not on the full sample.
- A sensitivity grid is not evidence of an optimal setting.
