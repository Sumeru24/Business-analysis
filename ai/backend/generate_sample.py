import csv
import random
from datetime import datetime, timedelta

random.seed(42)

CATEGORIES = {
    "Electronics": ["Headphones Pro", "Smart Watch", "Bluetooth Speaker", "USB-C Hub", "4K Webcam"],
    "Apparel":     ["Cotton T-Shirt", "Denim Jacket", "Running Shoes", "Wool Sweater", "Yoga Pants"],
    "Home":        ["Air Purifier", "Ceramic Mug Set", "LED Lamp", "Cookware Set", "Bedding Bundle"],
    "Beauty":      ["Vitamin C Serum", "Lipstick Trio", "Hair Dryer", "Face Mask Pack", "Perfume 50ml"],
    "Sports":      ["Yoga Mat", "Dumbbell Pair", "Trail Backpack", "Cycling Helmet", "Smart Jump Rope"],
}
REGIONS = ["North", "South", "East", "West", "Central"]
CUSTOMERS = [f"C{1000+i}" for i in range(220)]

import calendar

rows = []
start_year, start_month = 2024, 1
total_months = 23

base_orders_per_month = 80
growth_per_month = 4

month_orders = []
for m in range(total_months):
    cnt = int(base_orders_per_month * (1 + growth_per_month / 100) ** m)
    cnt = max(10, int(cnt * random.uniform(0.85, 1.15)))
    month_orders.append(cnt)

order_counter = 10000
for m, count in enumerate(month_orders):
    year  = start_year + (start_month - 1 + m) // 12
    month = (start_month - 1 + m) % 12 + 1
    days_in_month = calendar.monthrange(year, month)[1]
    for _ in range(count):
        cat = random.choice(list(CATEGORIES.keys()))
        product = random.choice(CATEGORIES[cat])
        qty = random.randint(1, 6)
        base_price = {
            "Electronics": random.uniform(40, 320),
            "Apparel":     random.uniform(15, 140),
            "Home":        random.uniform(20, 220),
            "Beauty":      random.uniform(8,  90),
            "Sports":      random.uniform(12, 180),
        }[cat]
        unit_price = round(base_price, 2)
        revenue = round(unit_price * qty, 2)
        day = random.randint(1, days_in_month)
        date = datetime(year, month, day).strftime("%Y-%m-%d")
        if random.random() < 0.02:
            revenue *= random.uniform(3, 6)
        rows.append({
            "order_id": f"O{order_counter}",
            "date": date,
            "customer_id": random.choice(CUSTOMERS),
            "region": random.choice(REGIONS),
            "category": cat,
            "product": product,
            "quantity": qty,
            "unit_price": unit_price,
            "revenue": round(revenue, 2),
        })
        order_counter += 1

rows.sort(key=lambda r: r["date"])

with open("sample_data.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

print(f"Wrote {len(rows)} rows to sample_data.csv")
