"""ROBUSTNESS VARIANT, NOT PUBLISHED. Same walk-forward ridge (alpha 10, top third, 10 bps), but the
three market features are winsorized at their 1st/99th percentiles computed inside each training
window. Writes to pipeline/out/robustness/ only; publish never reads this folder."""
import numpy as np

from pipeline.backtest import load_returns, run
from pipeline.model import load_features, rank_ic, walk_forward
from pipeline.paths import OUT

DIR = OUT / "robustness"


def main():
    coefs, preds = walk_forward(load_features(), winsor=(0.01, 0.99))
    _, m, _ = run(preds, *load_returns())
    ic = rank_ic(preds)
    DIR.mkdir(parents=True, exist_ok=True)
    coefs.to_csv(DIR / "winsor_coefficients.csv", index=False)
    preds.to_csv(DIR / "winsor_predictions.csv", index=False)
    m.round(4).to_csv(DIR / "winsor_metrics.csv", index=False)
    return ic, m


if __name__ == "__main__":
    ic, m = main()
    print(f"winsorized: rank IC mean={ic.mean():.4f} sd={ic.std():.4f} t={ic.mean() / ic.std() * np.sqrt(len(ic)):.2f} n={len(ic)}")
    print(m.round(4).to_string(index=False))
