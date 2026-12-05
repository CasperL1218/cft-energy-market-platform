"""Stock universe: the 21 equity holdings of XLE (verified against XLE's holdings page on 2026-12-05).

Cash lines (US Dollar, money-market fund) are excluded.
Known limitation: this is today's XLE list applied to past years (survivorship bias).
"""

SUBSECTORS = ["integrated", "upstream", "refiner", "midstream", "services"]

UNIVERSE = {
    "integrated": ["XOM", "CVX"],
    "upstream": ["COP", "EOG", "OXY", "DVN", "FANG", "EQT", "EXE", "APA", "TPL"],
    "refiner": ["PSX", "MPC", "VLO"],
    "midstream": ["WMB", "TRGP", "KMI", "OKE"],
    "services": ["SLB", "BKR", "HAL"],
}

TICKER_SUBSECTOR = {t: s for s, ts in UNIVERSE.items() for t in ts}
STOCKS = list(TICKER_SUBSECTOR)

CRUDE, OVX, SPX, XLE = "CL=F", "^OVX", "^GSPC", "XLE"
MARKET = [CRUDE, OVX, SPX, XLE]

START = "2014-01-01"
