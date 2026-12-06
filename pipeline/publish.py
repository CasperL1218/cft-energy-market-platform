"""Validate pipeline/out/*.csv against the data contract and copy them to frontend/public/data/."""
import json
import shutil
from datetime import datetime, timezone

import pandas as pd

from pipeline.paths import OUT, SITE_DATA

# Data contract from CFT_demo_build_plan.md (same order as frontend/src/data/types.ts).
SCHEMAS = {
    "prices.csv": ["date", "ticker", "subsector", "close"],
    "features.csv": ["week_end", "ticker", "subsector", "crude_mom_4w", "ovx_chg", "spx_ret",
                     "stock_mom_12w", "oil_beta", "target"],
    "coefficients.csv": ["refit_date", "feature", "coef"],
    "predictions.csv": ["week_end", "ticker", "score", "realized_excess"],
    "backtest.csv": ["week_end", "strategy", "equal_weight", "xle"],
    "metrics.csv": ["name", "total_return", "ann_return", "sharpe", "max_drawdown", "turnover"],
    "grid.csv": ["alpha", "top_frac", "cost_bps", "total_return", "sharpe", "max_drawdown", "turnover"],
}


def validate():
    errors = []
    for name, cols in SCHEMAS.items():
        path = OUT / name
        if not path.exists():
            errors.append(f"{name}: missing"); continue
        df = pd.read_csv(path, nrows=5)
        if list(df.columns) != cols:
            errors.append(f"{name}: columns {list(df.columns)} != {cols}")
        elif df.empty:
            errors.append(f"{name}: no rows")
    if errors:
        raise SystemExit("publish aborted, schema check failed:\n  " + "\n  ".join(errors))


def main():
    validate()
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    for name in SCHEMAS:
        shutil.copyfile(OUT / name, SITE_DATA / name)
    meta = {"synthetic": False, "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    (SITE_DATA / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(f"published {len(SCHEMAS)} files + meta.json to {SITE_DATA}")


if __name__ == "__main__":
    main()
