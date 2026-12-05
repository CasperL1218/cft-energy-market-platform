"""Weekly feature panel and forward target -> pipeline/out/features.csv.

Weeks are labelled by their Friday date (pandas 'W-FRI'); the value is the last close
of that week (Thursday when Friday is a holiday). Units follow the dummy files in
frontend/public/data/: all returns and changes are decimal fractions, ovx_chg is the
percent change of the OVX level, simple returns only.
"""
import numpy as np
import pandas as pd

from pipeline.paths import OUT
from pipeline.universe import CRUDE, OVX, SPX, TICKER_SUBSECTOR

FEATURE_COLS = ["crude_mom_4w", "ovx_chg", "spx_ret", "stock_mom_12w", "oil_beta"]
COLUMNS = ["week_end", "ticker", "subsector", *FEATURE_COLS, "target"]
BETA_WINDOW, BETA_MIN_OBS = 52, 26


def to_weekly(daily: pd.DataFrame, asof=None) -> pd.DataFrame:
    """Last available close per W-FRI week. Drops a final week that has not finished yet."""
    w = daily.resample("W-FRI").last()
    asof = pd.Timestamp(asof) if asof is not None else pd.Timestamp.today().normalize()
    return w[w.index <= asof] if w.index[-1] > asof else w


def simple_return(w: pd.DataFrame | pd.Series, lag: int):
    """P_t / P_{t-lag} - 1, NaN where the base price is <= 0 or missing."""
    base = w.shift(lag)
    return (w / base.where(base > 0)) - 1


def rolling_beta(y: pd.DataFrame, x: pd.Series, window=BETA_WINDOW, min_obs=BETA_MIN_OBS):
    """Rolling OLS slope of each column of y on x over trailing `window` weeks (inclusive of t),
    using only weeks where both are observed; NaN when fewer than min_obs such weeks."""
    out = {}
    for c in y.columns:
        ok = y[c].notna() & x.notna()
        xs, ys = x.where(ok, 0.0), y[c].where(ok, 0.0)
        r = lambda s: s.rolling(window, min_periods=1).sum()
        n, sx, sy = r(ok.astype(float)), r(xs), r(ys)
        sxx, sxy = r(xs * xs), r(xs * ys)
        var = sxx - sx * sx / n
        beta = (sxy - sx * sy / n) / var.where(var > 0)
        out[c] = beta.where(n >= min_obs)
    return pd.DataFrame(out)


def build_features(stocks_daily: pd.DataFrame, market_daily: pd.DataFrame, asof=None) -> pd.DataFrame:
    sw = to_weekly(stocks_daily, asof)
    mw = to_weekly(market_daily, asof).reindex(sw.index)

    market = pd.DataFrame(
        {
            "crude_mom_4w": simple_return(mw[CRUDE], 4),
            "ovx_chg": simple_return(mw[OVX], 1),
            "spx_ret": simple_return(mw[SPX], 1),
        }
    )
    stock_ret = simple_return(sw, 1)
    mom12 = simple_return(sw, 12)
    beta = rolling_beta(stock_ret, simple_return(mw[CRUDE], 1))

    # Target: next week's return minus that week's cross-sectional mean (over stocks with a return).
    next_ret = stock_ret.shift(-1)
    target = next_ret.sub(next_ret.mean(axis=1), axis=0)

    panel = pd.concat(
        {"close": sw, "stock_mom_12w": mom12, "oil_beta": beta, "target": target}, axis=1
    ).stack(future_stack=True)
    panel.index.names = ["week_end", "ticker"]
    panel = panel[panel["close"].notna()].reset_index()  # one row per stock-week with a price
    panel = panel.join(market, on="week_end")
    panel["subsector"] = panel["ticker"].map(TICKER_SUBSECTOR)
    return panel[COLUMNS].sort_values(["week_end", "ticker"]).reset_index(drop=True)


def write_features(df: pd.DataFrame):
    out = df.copy()
    out["week_end"] = out["week_end"].dt.strftime("%Y-%m-%d")
    for c in ["crude_mom_4w", "ovx_chg", "spx_ret", "stock_mom_12w", "target"]:
        out[c] = out[c].round(5)
    out["oil_beta"] = out["oil_beta"].round(4)
    OUT.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT / "features.csv", index=False)
    return out


def main():
    from pipeline.data import load_all

    stocks, market, _ = load_all()
    return write_features(build_features(stocks, market))


if __name__ == "__main__":
    main()
