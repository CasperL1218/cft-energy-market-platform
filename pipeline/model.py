"""Walk-forward ridge -> pipeline/out/coefficients.csv, pipeline/out/predictions.csv.

Model matrix (20 columns):
  stock_mom_12w, oil_beta                 cross-sectionally z-scored within each week
  <mkt>:<subsector>  for mkt in MARKET_FEATS, subsector in SUBSECTORS   (15)
  <mkt>:oil_beta     market feature x the week's z-scored oil_beta      (3)
Expanding window, refit on the first week of each calendar month, minimum 156 training
weeks. Training rows at refit date R are weeks t < R (their target, which needs the close
of week t+1 <= R, is known by R). Columns are standardized inside each training window;
the target stays in return units, so coefficients are weekly excess return per 1 SD.
"""
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler

from pipeline.paths import OUT
from pipeline.universe import SUBSECTORS

MARKET_FEATS = ["crude_mom_4w", "ovx_chg", "spx_ret"]
STOCK_FEATS = ["stock_mom_12w", "oil_beta"]
MIN_TRAIN_WEEKS = 156
DEFAULT_ALPHA = 10.0
GROUPS = {
    "stock-level": STOCK_FEATS,
    "market x subsector": [f"{m}:{s}" for m in MARKET_FEATS for s in SUBSECTORS],
    "market x oil_beta": [f"{m}:oil_beta" for m in MARKET_FEATS],
}
X_COLS = [c for cols in GROUPS.values() for c in cols]


def _zscore_within_week(df, col):
    g = df.groupby("week_end")[col]
    return (df[col] - g.transform("mean")) / g.transform("std", ddof=0)


def _interactions(df: pd.DataFrame, bounds=None) -> pd.DataFrame:
    """Market x subsector and market x z(oil_beta) columns. `bounds` = {mkt: (lo, hi)} clips the
    market features first (robustness variant only; the headline spec passes None)."""
    out = {}
    for m in MARKET_FEATS:
        v = df[m] if bounds is None else df[m].clip(*bounds[m])
        for s in SUBSECTORS:
            out[f"{m}:{s}"] = v * (df["subsector"] == s)
        out[f"{m}:oil_beta"] = v * df["oil_beta"]
    return pd.DataFrame(out, index=df.index)


def design_matrix(features: pd.DataFrame) -> pd.DataFrame:
    """Rows: week_end, ticker, subsector, raw market feats, X_COLS..., target. Rows with a NaN input
    feature are dropped (target may still be NaN, e.g. the final week)."""
    f = features.dropna(subset=MARKET_FEATS + STOCK_FEATS).copy()
    for c in STOCK_FEATS:
        f[c] = _zscore_within_week(f, c)
    X = pd.concat([f[STOCK_FEATS], _interactions(f)], axis=1)[X_COLS]
    out = pd.concat([f[["week_end", "ticker", "subsector"]], f[MARKET_FEATS].add_prefix("raw_"), X, f[["target"]]], axis=1)
    return out.dropna(subset=X_COLS).reset_index(drop=True)


def _rebuild(df, bounds):
    raw = df[["subsector", "oil_beta"]].join(df[[f"raw_{m}" for m in MARKET_FEATS]].rename(columns=lambda c: c[4:]))
    df = df.copy()
    df[_interactions(raw).columns] = _interactions(raw, bounds)
    return df


def refit_dates(weeks: pd.Series) -> list:
    w = pd.Series(sorted(pd.to_datetime(weeks).unique()))
    return list(w.groupby(w.dt.to_period("M")).min())


def walk_forward(features: pd.DataFrame, alpha=DEFAULT_ALPHA, winsor=None):
    """Return (coefficients long DataFrame, predictions DataFrame).

    winsor=(lo_q, hi_q) is the robustness variant: market features are clipped at those quantiles,
    computed on the training window's weeks only, in both the training and the prediction rows."""
    dm = design_matrix(features)
    dm["week_end"] = pd.to_datetime(dm["week_end"])
    train_all = dm.dropna(subset=["target"])
    weeks = sorted(dm["week_end"].unique())
    refits = refit_dates(pd.Series(weeks))

    coefs, preds = [], []
    for i, R in enumerate(refits):
        tr = train_all[train_all["week_end"] < R]
        if tr["week_end"].nunique() < MIN_TRAIN_WEEKS:
            continue
        nxt = refits[i + 1] if i + 1 < len(refits) else pd.Timestamp.max
        te = dm[(dm["week_end"] >= R) & (dm["week_end"] < nxt)]
        if winsor is not None:
            wk = tr.drop_duplicates("week_end")  # market features: one value per week
            bounds = {m: tuple(wk[f"raw_{m}"].quantile(list(winsor))) for m in MARKET_FEATS}
            tr, te = _rebuild(tr, bounds), _rebuild(te, bounds)
        scaler = StandardScaler().fit(tr[X_COLS])
        # a column that is constant in the window (std 0) is left at 0 by StandardScaler
        model = Ridge(alpha=alpha).fit(scaler.transform(tr[X_COLS]), tr["target"])
        coefs.append(pd.DataFrame({"refit_date": R, "feature": X_COLS, "coef": model.coef_}))
        if len(te):
            preds.append(pd.DataFrame({
                "week_end": te["week_end"].values,
                "ticker": te["ticker"].values,
                "score": model.predict(scaler.transform(te[X_COLS])),
                "realized_excess": te["target"].values,
            }))
    return pd.concat(coefs, ignore_index=True), pd.concat(preds, ignore_index=True)


def write_outputs(coefs, preds):
    c = coefs.copy(); p = preds.copy()
    c["refit_date"] = c["refit_date"].dt.strftime("%Y-%m-%d")
    p["week_end"] = p["week_end"].dt.strftime("%Y-%m-%d")
    c["coef"] = c["coef"].round(6)
    p["score"] = p["score"].round(6)
    p["realized_excess"] = p["realized_excess"].round(5)
    OUT.mkdir(parents=True, exist_ok=True)
    c.to_csv(OUT / "coefficients.csv", index=False)
    p.sort_values(["week_end", "ticker"]).to_csv(OUT / "predictions.csv", index=False)


def rank_ic(preds: pd.DataFrame) -> pd.Series:
    """Weekly Spearman correlation of score vs realized_excess (weeks with a realized target)."""
    p = preds.dropna(subset=["realized_excess"])
    return p.groupby("week_end").apply(
        lambda g: g["score"].rank().corr(g["realized_excess"].rank()), include_groups=False
    )


def load_features():
    return pd.read_csv(OUT / "features.csv", parse_dates=["week_end"])


def main(alpha=DEFAULT_ALPHA):
    coefs, preds = walk_forward(load_features(), alpha)
    write_outputs(coefs, preds)
    return coefs, preds


if __name__ == "__main__":
    main()
