"""End to end: data -> features -> model -> backtest + grid -> publish.
Usage: python -m pipeline.run_all [--refresh]   (--refresh re-downloads instead of using data/raw/)"""
import argparse
import logging

from pipeline import backtest, data, features, model, publish


def main(refresh=False):
    stocks, market, failed = data.main(refresh=refresh)
    if failed:
        logging.warning("tickers dropped: %s", failed)
    features.write_features(features.build_features(stocks, market))
    model.main()
    backtest.main(with_grid=True)
    publish.main()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    p = argparse.ArgumentParser()
    p.add_argument("--refresh", action="store_true")
    main(refresh=p.parse_args().refresh)
