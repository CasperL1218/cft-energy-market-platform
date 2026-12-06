"""Download daily adjusted closes with yfinance, cache them in data/raw/, write pipeline/out/prices.csv."""
import argparse
import logging

import pandas as pd

from pipeline.paths import OUT, RAW
from pipeline.universe import MARKET, START, STOCKS, TICKER_SUBSECTOR

log = logging.getLogger("pipeline.data")

# EXE is the post-bankruptcy Chesapeake (Chapter 11 in 2020, new shares listed Feb 2021,
# ticker CHK -> EXE in Oct 2024). Anything before the relisting is not the same equity,
# so it is treated as missing regardless of what the data source returns.
SUSPECT_BEFORE = {"EXE": "2021-02-10"}


def _cache_path(ticker):
    return RAW / f"{ticker.replace('^', '').replace('=', '_')}.csv"


def fetch(ticker, refresh=False):
    """Daily adjusted close as a Series indexed by date, or None if the download fails."""
    path = _cache_path(ticker)
    if path.exists() and not refresh:
        s = pd.read_csv(path, index_col=0, parse_dates=True).iloc[:, 0]
    else:
        import yfinance as yf

        try:
            df = yf.download(ticker, start=START, auto_adjust=True, progress=False, threads=False)
        except Exception as e:  # network or parsing failure: log and move on
            log.warning("download failed for %s: %s", ticker, e)
            return None
        if df is None or df.empty:
            log.warning("no data returned for %s", ticker)
            return None
        close = df["Close"]
        if isinstance(close, pd.DataFrame):
            close = close.iloc[:, 0]
        s = close.dropna().rename("close")
        s.index = pd.to_datetime(s.index).tz_localize(None)
        s.index.name = "date"
        RAW.mkdir(parents=True, exist_ok=True)
        s.to_csv(path)
    s = s.dropna()
    s.name = ticker
    return s if len(s) else None


def load_all(refresh=False):
    """Return (stock closes DataFrame, market closes DataFrame, list of failed tickers)."""
    failed, stocks, market = [], {}, {}
    for t in STOCKS + MARKET:
        s = fetch(t, refresh=refresh)
        if s is None:
            failed.append(t)
            continue
        if t in SUSPECT_BEFORE:
            s = s[s.index >= SUSPECT_BEFORE[t]]
        (stocks if t in TICKER_SUBSECTOR else market)[t] = s
    return pd.DataFrame(stocks).sort_index(), pd.DataFrame(market).sort_index(), failed


def write_prices(stocks):
    long = stocks.stack().rename("close").reset_index()
    long.columns = ["date", "ticker", "close"]
    long["subsector"] = long["ticker"].map(TICKER_SUBSECTOR)
    long["date"] = long["date"].dt.strftime("%Y-%m-%d")
    long["close"] = long["close"].round(2)
    long = long.sort_values(["ticker", "date"])[["date", "ticker", "subsector", "close"]]
    OUT.mkdir(parents=True, exist_ok=True)
    long.to_csv(OUT / "prices.csv", index=False)
    return long


def main(refresh=False):
    stocks, market, failed = load_all(refresh=refresh)
    write_prices(stocks)
    for t in failed:
        log.warning("dropped (no data): %s", t)
    return stocks, market, failed


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    p = argparse.ArgumentParser()
    p.add_argument("--refresh", action="store_true", help="re-download instead of using data/raw/ cache")
    main(refresh=p.parse_args().refresh)
