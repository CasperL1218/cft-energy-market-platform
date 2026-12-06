# CFT Oil Market Project

A weekly walk-forward test of whether oil-market signals help rank the 21 US energy stocks currently held by XLE. Each Friday, a ridge regression scores every stock on its expected next-week return relative to the equal-weight energy basket. It uses market regime features (crude momentum, OVX change, S&P 500 return), stock features (12-week momentum, rolling oil beta), and their interactions with subsector and oil beta. The portfolio holds the top third, equal-weight, rebalances weekly, and pays 10 bps per unit of turnover. The model is refit monthly on an expanding window, so every prediction uses only past data.

**Result as found (data through 2026-12-04, backtest from 2017-07):**

- **No out-of-sample edge.** After costs, the strategy trails the equal-weight basket: 9.0% a year (Sharpe 0.43) against 15.8% (Sharpe 0.61). XLE buy-and-hold returned 11.9% (Sharpe 0.52).
- **Costs explain the gap.** Before costs the strategy returned 15.7% a year, level with the basket. Trading costs on about 115% average weekly turnover account for the difference.
- **No detectable signal.** The weekly rank correlation between predicted and realized excess returns averages -0.016 (t = -1.1 over 491 weeks), which is not distinguishable from zero.

The Overview tab recomputes these figures from the published files, so it stays current when the data is refreshed.

## The six tabs

- **Overview.** What the strategy does, then a "What we found" summary generated from `metrics.csv` and `predictions.csv`. Below that: the key numbers, the limitations, a table of all portfolios, and this week's picks (top third by the latest score, with subsector).
- **Stocks.** One panel per subsector (integrated, upstream, refiner, midstream, services). Weekly closes are rebased to 100 at each stock's first valid close, on a shared log scale. Chips filter subsectors. Late listings such as EXE start where their history starts.
- **Features.** Small multiples of the three market features over time, plus a stock-by-week heatmap of the last 104 weeks for 12-week momentum or oil beta. Blank cells mark weeks before a stock lists or still inside a feature's warm-up window.
- **Model.** The latest 20 ridge coefficients in basis points, sorted by magnitude and colored by group (stock-level, market × subsector, market × oil beta). Coefficients over time, with a group selector (at most 5 lines). The weekly Spearman rank correlation between score and realized excess return, with a 26-week rolling mean.
- **Backtest.** Growth of $1 net of costs for the strategy, the equal-weight basket and XLE, plus a drawdown chart. 2020 and 2022 are shaded on both. The performance table includes the strategy before costs.
- **Explore.** Dropdowns for ridge alpha, top fraction and cost (bps) select one of 60 precomputed backtests, shown next to the equal-weight basket. This is a sensitivity view, not a search for the best setting: tuning on the same backtest would overfit.

When `frontend/public/data/meta.json` has `"synthetic": true`, every page shows a SYNTHETIC DATA badge.

## Run the site

Requires Node 18+.

```bash
cd frontend
npm install
npm run dev        # dev server at http://localhost:5173/
npm run build      # type-check and build into frontend/dist/
npm run preview    # serve the production build at http://localhost:4173/
```

The site is static. It only reads the files in `frontend/public/data/`, and does no modelling in the browser beyond the weekly rank correlation. The build uses a relative base path and hash routing, so you can host `dist/` from any subpath.

## Refresh the data

The Python pipeline lives in `pipeline/`. It downloads prices with yfinance, builds the weekly features, runs the walk-forward ridge and the backtest, and publishes the results to the site. Run every command from the **repo root**. It needs Python 3 and pandas 2.1 or newer (`requirements.txt` pins `pandas>=2.1`).

```bash
python3 -m venv pipeline/.venv
source pipeline/.venv/bin/activate
pip install -r pipeline/requirements.txt

python -m pipeline.run_all              # data -> features -> model -> backtest + grid -> publish
python -m pipeline.run_all --refresh    # same, but re-download prices instead of using the data/raw/ cache
python -m pipeline.publish              # only re-validate pipeline/out/*.csv and copy them to the site
```

- `run_all` writes intermediate results to `pipeline/out/` and ends by publishing.
- `publish` checks every file against the data contract and aborts if a column is missing or renamed. It then copies the files to `frontend/public/data/` and writes `meta.json` with `"synthetic": false`.
- Raw downloads are cached in `data/raw/`. Without `--refresh`, the pipeline reuses them.
- `python -m pipeline.robustness` runs an unpublished variant with winsorized market features. It writes only to `pipeline/out/robustness/`.

### Leakage tests

```bash
python -m pytest pipeline/tests -q
```

The tests check that:
- features at week *t* use no data after *t*;
- the target uses only week *t+1*;
- the final week has no target;
- a negative base price (as `CL=F` had in April 2020) gives a missing momentum value rather than a wrong one.

## Data contract

The site reads these files from `frontend/public/data/`. The pipeline writes them, and `publish` validates the column names.

| Tab | File | Columns |
| :- | :- | :- |
| Stocks | `prices.csv` | date, ticker, subsector, close |
| Features | `features.csv` | week_end, ticker, subsector, crude_mom_4w, ovx_chg, spx_ret, stock_mom_12w, oil_beta, target |
| Model | `coefficients.csv` | refit_date, feature, coef |
| Model, Overview | `predictions.csv` | week_end, ticker, score, realized_excess |
| Backtest | `backtest.csv` | week_end, strategy, equal_weight, xle (growth of $1, net of costs) |
| Backtest, Overview, Explore | `metrics.csv` | name, total_return, ann_return, sharpe, max_drawdown, turnover (rows: strategy, strategy_gross, equal_weight, xle) |
| Explore | `grid.csv` | alpha, top_frac, cost_bps, total_return, sharpe, max_drawdown, turnover |
| All (badge) | `meta.json` | `{"synthetic": true/false, "generated_at": "<ISO 8601 UTC>"}` |

Units follow these conventions:
- Returns, changes and drawdowns are decimal fractions (`0.05` = 5%).
- Dates are `YYYY-MM-DD`, and blank cells mean missing.
- Coefficient names are either stock-level (`oil_beta`) or interactions written `<market feature>:<modifier>` (`crude_mom_4w:upstream`, `crude_mom_4w:oil_beta`).

See **[CFT_demo_build_plan.md](CFT_demo_build_plan.md)** ("Architecture" and "Units and formats") for the full per-column units, and `frontend/src/data/types.ts` for the matching TypeScript types.

## Dummy data (careful)

`npm run dummy-data` (in `frontend/`) **overwrites every file in `frontend/public/data/`** with seeded synthetic data. The dummy files have the same shape as the real ones: 2014 start, warm-up blanks, one late listing, and 20 coefficients. The generator is `scripts/make_dummy_data.mjs`, and it sets `"synthetic": true` so the badge appears.

A guard refuses to run if `meta.json` says `"synthetic": false`, or if CSV files exist without a readable `meta.json`. To overwrite real data on purpose:

```bash
npm run dummy-data -- --force
```

To get the real data back, run `python -m pipeline.publish` from the repo root (it copies from `pipeline/out/`), or `git checkout -- frontend/public/data`.

## Limitations

- **Survivorship bias.** Today's XLE holdings are applied to past years, so names that left the index or failed are missing.
- **Small sample.** The portfolio holds about 7 names, so single-stock moves drive weekly returns.
- **Crude contract rolls.** `CL=F` is the front-month futures contract and rolls between expiries. Crude values for March-May 2020 are partly roll artifacts (the contract went negative in April 2020).
- **Late listing.** EXE only enters the universe in 2021, when its price history starts.
- **Missing feature families.** There are no EIA inventory, CFTC positioning or geopolitical features yet. The model only sees crude, OVX and S&P 500 market features plus stock momentum and oil beta.

## Repository layout

```
frontend/                React + Vite + TypeScript site (Recharts, papaparse)
  public/data/           files the site renders (the data contract)
  src/                   pages, components, data loading and formatting
pipeline/                Python pipeline (data, features, model, backtest, publish, tests)
  out/                   pipeline output before publishing (plus robustness/)
data/raw/                cached yfinance downloads
scripts/                 make_dummy_data.mjs
CFT_demo_build_plan.md   build plan and data contract
```
