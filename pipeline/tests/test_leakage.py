"""Leakage tests: features at week t use only data up to t; the target uses only week t+1.

Method: rebuild the panel from data truncated at a cut date. Every feature for weeks
<= cut must be identical to the full-sample panel (so nothing after week_end is used).
Then perturb prices strictly after week t+1 and check targets at t are unchanged, while
perturbing week t+1 does change them (strictly forward-looking, one week ahead).
"""
import numpy as np
import pandas as pd
import pytest

from pipeline.features import FEATURE_COLS, build_features
from pipeline.universe import CRUDE, OVX, SPX, XLE

ASOF = "2030-01-01"


def synthetic(seed=0):
    rng = np.random.default_rng(seed)
    days = pd.bdate_range("2018-01-01", "2021-06-30")
    walk = lambda n, s: 50 * np.exp(np.cumsum(rng.normal(0, s, n)))
    stocks = pd.DataFrame({t: walk(len(days), 0.02) for t in ["XOM", "COP", "PSX", "WMB", "SLB"]}, index=days)
    stocks.loc[:"2019-03-01", "WMB"] = np.nan  # short history name
    market = pd.DataFrame({CRUDE: walk(len(days), 0.03), OVX: walk(len(days), 0.05),
                           SPX: walk(len(days), 0.01), XLE: walk(len(days), 0.015)}, index=days)
    return stocks, market


@pytest.mark.parametrize("cut", ["2019-06-14", "2020-03-20", "2021-01-08"])
def test_features_use_no_future_data(cut):
    stocks, market = synthetic()
    full = build_features(stocks, market, ASOF).set_index(["week_end", "ticker"])
    trunc = build_features(stocks[:cut], market[:cut], ASOF).set_index(["week_end", "ticker"])
    common = trunc.index
    assert len(common) > 0 and common.get_level_values(0).max() == pd.Timestamp(cut)
    pd.testing.assert_frame_equal(full.loc[common, FEATURE_COLS], trunc[FEATURE_COLS])


def test_target_is_strictly_next_week():
    stocks, market = synthetic()
    base = build_features(stocks, market, ASOF).set_index(["week_end", "ticker"])
    t = pd.Timestamp("2020-06-05")
    t1, t2 = t + pd.Timedelta(weeks=1), t + pd.Timedelta(weeks=2)

    # Changing anything strictly after week t+1 leaves target(t) and features(t) alone.
    s2 = stocks.copy(); s2.loc[s2.index > t1] *= 3.0
    later = build_features(s2, market, ASOF).set_index(["week_end", "ticker"])
    pd.testing.assert_frame_equal(base.loc[t], later.loc[t])

    # Changing the week t+1 close of one stock changes target(t) but no feature at t.
    s3 = stocks.copy(); s3.loc[(s3.index > t) & (s3.index <= t1), "XOM"] *= 1.10
    moved = build_features(s3, market, ASOF).set_index(["week_end", "ticker"])
    pd.testing.assert_frame_equal(base.loc[t, FEATURE_COLS], moved.loc[t, FEATURE_COLS])
    assert moved.loc[(t, "XOM"), "target"] > base.loc[(t, "XOM"), "target"]

    # Target is excess return: sums to ~0 across stocks each week.
    sums = base["target"].groupby(level=0).sum().dropna()
    assert np.allclose(sums, 0, atol=1e-12)


def test_final_week_has_no_target():
    stocks, market = synthetic()
    f = build_features(stocks, market, ASOF)
    last = f["week_end"].max()
    assert f.loc[f.week_end == last, "target"].isna().all()
    assert f.loc[f.week_end < last, "target"].notna().any()


def test_negative_base_price_gives_nan_momentum():
    stocks, market = synthetic()
    market.loc["2020-04-15":"2020-04-17", CRUDE] = -5.0  # negative Friday close
    f = build_features(stocks, market, ASOF).set_index("week_end")
    after = f.loc["2020-05-15", "crude_mom_4w"]  # base week 2020-04-17
    assert after.isna().all()
