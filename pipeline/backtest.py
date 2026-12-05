"""Vectorized weekly backtest -> pipeline/out/backtest.csv, metrics.csv, grid.csv.

Week t: hold the top `top_frac` of names by score (k = max(1, round(n * top_frac)), n = names
scored that week), equal weight, earn their raw return from week t to t+1, pay
turnover * cost_bps / 1e4 with turnover = sum |w_t - w_{t-1}| (first week = full turnover).
Growth-of-$1 rows are labelled by the date the value is observed: 1.0 at the first
prediction week, then the value after each week's return.
"""
import numpy as np
import pandas as pd

from pipeline.features import simple_return, to_weekly
from pipeline.paths import OUT
from pipeline.universe import XLE

DEFAULT_TOP_FRAC, DEFAULT_COST_BPS = 1 / 3, 10.0
GRID = dict(alpha=[0.1, 1, 10, 100, 1000], top_frac=[0.2, 0.33, 0.5], cost_bps=[0, 5, 10, 20])
METRIC_COLS = ["name", "total_return", "ann_return", "sharpe", "max_drawdown", "turnover"]


def weekly_returns(stocks_daily, market_daily):
    """Next-week raw return per stock (index week t = return from t to t+1) and XLE's."""
    sw = to_weekly(stocks_daily)
    xw = to_weekly(market_daily[[XLE]]).reindex(sw.index)[XLE]
    return simple_return(sw, 1).shift(-1), simple_return(xw, 1).shift(-1)


def _wide(preds, col):
    return preds.pivot(index="week_end", columns="ticker", values=col).sort_index()


def selection_weights(scores: pd.DataFrame, top_frac: float) -> pd.DataFrame:
    n = scores.notna().sum(axis=1)
    k = np.maximum(1, np.round(n * top_frac)).astype(int)
    rank = scores.rank(axis=1, ascending=False, method="first")
    sel = rank.le(k, axis=0)
    return sel.div(sel.sum(axis=1), axis=0).fillna(0.0)


def portfolio(weights: pd.DataFrame, next_ret: pd.DataFrame, cost_bps: float):
    """Weekly net returns, gross returns and turnover. A held name with no next-week return
    is dropped from that week's mean (weights renormalized)."""
    r = next_ret.reindex(index=weights.index, columns=weights.columns)
    held = weights.where(r.notna(), 0.0)
    gross = (held * r.fillna(0)).sum(axis=1) / held.sum(axis=1)
    turnover = weights.diff().abs().sum(axis=1)
    turnover.iloc[0] = weights.iloc[0].abs().sum()
    return gross - turnover * cost_bps / 1e4, gross, turnover


def growth(weekly: pd.Series) -> pd.Series:
    """Weekly returns indexed by week t -> growth of $1 indexed by observation date."""
    realized = weekly.dropna()
    dates = list(weekly.index)
    vals = (1 + realized).cumprod()
    idx_next = {d: dates[i + 1] for i, d in enumerate(dates[:-1])}
    g = pd.Series(vals.values, index=[idx_next[d] for d in realized.index])
    return pd.concat([pd.Series([1.0], index=[dates[0]]), g])


def metrics(name, weekly: pd.Series, turnover: float):
    w = weekly.dropna()
    g = (1 + w).cumprod()
    dd = g / g.cummax().clip(lower=1.0) - 1
    return dict(
        name=name,
        total_return=g.iloc[-1] - 1,
        ann_return=g.iloc[-1] ** (52 / len(w)) - 1,
        sharpe=w.mean() / w.std() * np.sqrt(52),
        max_drawdown=dd.min(),
        turnover=turnover,
    )


def run(preds, next_ret, xle_next, top_frac=DEFAULT_TOP_FRAC, cost_bps=DEFAULT_COST_BPS):
    """Return (backtest growth DataFrame, metrics DataFrame) for one prediction set."""
    preds = preds.copy(); preds["week_end"] = pd.to_datetime(preds["week_end"])
    scores = _wide(preds, "score")
    realized_weeks = preds.dropna(subset=["realized_excess"])["week_end"].unique()

    w = selection_weights(scores, top_frac)
    net, gross, to = portfolio(w, next_ret, cost_bps)
    ew_w = scores.notna().astype(float); ew_w = ew_w.div(ew_w.sum(axis=1), axis=0)
    ew, _, ew_to = portfolio(ew_w, next_ret, 0.0)
    xle = xle_next.reindex(scores.index)
    xle_to = pd.Series(0.0, index=scores.index); xle_to.iloc[0] = 1.0

    keep = scores.index.isin(realized_weeks)  # final week: no realized return yet
    series = {k: v.where(keep) for k, v in dict(strategy=net, equal_weight=ew, xle=xle, strategy_gross=gross).items()}
    bt = pd.DataFrame({k: growth(series[k]) for k in ["strategy", "equal_weight", "xle"]})
    bt.index.name = "week_end"
    m = pd.DataFrame([
        metrics("strategy", series["strategy"], to[keep].mean()),
        metrics("equal_weight", series["equal_weight"], ew_to[keep].mean()),
        metrics("xle", series["xle"], xle_to[keep].mean()),
        metrics("strategy_gross", series["strategy_gross"], to[keep].mean()),
    ])[METRIC_COLS]
    return bt, m, dict(net=series["strategy"], gross=series["strategy_gross"], turnover=to[keep])


def grid(features, next_ret, xle_next):
    from pipeline.model import walk_forward

    rows = []
    for a in GRID["alpha"]:
        _, preds = walk_forward(features, alpha=a)
        for tf in GRID["top_frac"]:
            for c in GRID["cost_bps"]:
                _, m, _ = run(preds, next_ret, xle_next, tf, c)
                s = m.set_index("name").loc["strategy"]
                rows.append(dict(alpha=a, top_frac=tf, cost_bps=c, **s[["total_return", "sharpe", "max_drawdown", "turnover"]]))
    return pd.DataFrame(rows)


def write_outputs(bt, m, g=None):
    bt = bt.copy(); bt.index = bt.index.strftime("%Y-%m-%d")
    bt.round(5).to_csv(OUT / "backtest.csv")
    m.round(4).to_csv(OUT / "metrics.csv", index=False)
    if g is not None:
        g.round(4).to_csv(OUT / "grid.csv", index=False)


def load_returns():
    from pipeline.data import load_all

    stocks, market, _ = load_all()
    return weekly_returns(stocks, market)


def main(with_grid=True):
    from pipeline.model import load_features

    next_ret, xle_next = load_returns()
    preds = pd.read_csv(OUT / "predictions.csv", parse_dates=["week_end"])
    bt, m, _ = run(preds, next_ret, xle_next)
    g = grid(load_features(), next_ret, xle_next) if with_grid else None
    write_outputs(bt, m, g)
    return bt, m, g


if __name__ == "__main__":
    main()
