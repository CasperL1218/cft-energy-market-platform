from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent  # worktree root
RAW = ROOT / "data" / "raw"
OUT = ROOT / "pipeline" / "out"
SITE_DATA = ROOT / "frontend" / "public" / "data"
