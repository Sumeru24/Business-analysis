import random
from analysis import compute_kpis, get_columns

INDUSTRY_BENCHMARKS = {
    "retail":     {"aov": 75,  "growth": 4.5, "conversion": 2.6},
    "saas":       {"aov": 320, "growth": 8.0, "conversion": 3.5},
    "ecommerce":  {"aov": 90,  "growth": 6.2, "conversion": 2.9},
    "services":   {"aov": 250, "growth": 5.0, "conversion": 4.1},
    "wholesale":  {"aov": 1200,"growth": 3.0, "conversion": 5.5},
}

COMPETITOR_POOL = {
    "retail": [
        {"name": "MarketLeader Co.", "marketShare": 28, "growth": 6.1, "strength": "Brand recognition"},
        {"name": "ValueMart",       "marketShare": 19, "growth": 3.8, "strength": "Pricing"},
        {"name": "TrendBoutique",   "marketShare": 11, "growth": 9.4, "strength": "Social marketing"},
        {"name": "QuickShip Direct","marketShare": 8,  "growth": 7.2, "strength": "Logistics"},
    ],
    "saas": [
        {"name": "CloudGiant",      "marketShare": 34, "growth": 12.0, "strength": "Enterprise sales"},
        {"name": "DevTools Plus",   "marketShare": 17, "growth": 9.5,  "strength": "Developer love"},
        {"name": "SimpleSuite",     "marketShare": 12, "growth": 6.0,  "strength": "Ease of use"},
        {"name": "OpenStack Rivals","marketShare": 9,  "growth": 14.2, "strength": "Open source"},
    ],
    "ecommerce": [
        {"name": "MegaCart",        "marketShare": 30, "growth": 7.5, "strength": "Selection"},
        {"name": "FastShip Direct", "marketShare": 16, "growth": 10.0,"strength": "Delivery speed"},
        {"name": "NicheStyle",      "marketShare": 9,  "growth": 8.8, "strength": "Curation"},
    ],
    "services": [
        {"name": "PrimeConsulting", "marketShare": 24, "growth": 5.2, "strength": "Reputation"},
        {"name": "AgileWorks",      "marketShare": 14, "growth": 8.0, "strength": "Speed"},
        {"name": "BoutiqueGroup",   "marketShare": 7,  "growth": 6.5, "strength": "Specialization"},
    ],
    "wholesale": [
        {"name": "BulkSupply Inc.", "marketShare": 32, "growth": 3.5, "strength": "Scale"},
        {"name": "RegionalDist Co", "marketShare": 18, "growth": 4.2, "strength": "Network"},
    ],
}


def _percentile_from_growth(growth, benchmark_growth):
    if benchmark_growth <= 0:
        benchmark_growth = 1
    ratio = (growth + 5) / (benchmark_growth + 5)
    pct = max(5, min(95, int(ratio * 50 + 25)))
    return pct


def analyze_competitors(df, industry="retail"):
    industry = industry.lower()
    if industry not in INDUSTRY_BENCHMARKS:
        industry = "retail"
    bench = INDUSTRY_BENCHMARKS[industry]
    competitors = COMPETITOR_POOL.get(industry, COMPETITOR_POOL["retail"])

    kpis = compute_kpis(df) if df is not None else {"avg_order_value": 0, "month_over_month_growth": 0}
    aov = kpis.get("avg_order_value", 0)
    growth = kpis.get("month_over_month_growth", 0)

    aov_gap = round(aov - bench["aov"], 2)
    growth_gap = round(growth - bench["growth"], 2)
    percentile = _percentile_from_growth(growth, bench["growth"])

    swot = {
        "strengths": [],
        "weaknesses": [],
        "opportunities": [],
        "threats": [],
    }
    if aov >= bench["aov"]:
        swot["strengths"].append(f"AOV beats industry benchmark by ${aov_gap}.")
    else:
        swot["weaknesses"].append(f"AOV trails industry by ${abs(aov_gap)}.")
    if growth >= bench["growth"]:
        swot["strengths"].append(f"Growth outpaces industry by {growth_gap}%.")
    else:
        swot["weaknesses"].append(f"Growth lags industry by {abs(growth_gap)}%.")

    swot["opportunities"] = [
        "Expand into high-margin product bundles to lift AOV.",
        f"Target customers churning from {competitors[0]['name']} with a price-led campaign.",
        "Invest in retention automation — small lift compounds vs. benchmark.",
    ]
    swot["threats"] = [
        f"{competitors[0]['name']} holds {competitors[0]['marketShare']}% market share.",
        "Rising acquisition costs across the industry.",
        f"Fast-growing challenger {competitors[-1]['name']} expanding at {competitors[-1]['growth']}%.",
    ]

    return {
        "industry": industry,
        "benchmark": {
            "industry_aov": bench["aov"],
            "industry_growth_pct": bench["growth"],
            "industry_conversion_pct": bench["conversion"],
            "your_aov": aov,
            "your_growth_pct": growth,
            "aov_gap": aov_gap,
            "growth_gap": growth_gap,
            "percentile": percentile,
        },
        "competitors": competitors,
        "swot": swot,
        "opportunities": swot["opportunities"],
    }
