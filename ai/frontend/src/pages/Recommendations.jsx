import React, { useEffect, useMemo, useState } from "react";
import {
  Wand2, Package, Users, Boxes, Sparkles, RefreshCw, ArrowRight,
  TrendingUp, TrendingDown, Tag, Network, Layers,
} from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const TABS = [
  { id: "products",  label: "Products to Promote",  icon: Package, desc: "Momentum-driven, ranked by recent revenue & unit growth." },
  { id: "customers", label: "Customers to Target",   icon: Users,   desc: "Win-back, upsell, and reward cohorts from RFM." },
  { id: "inventory", label: "Inventory Actions",     icon: Boxes,   desc: "Restock, reduce, or diversify based on velocity." },
  { id: "rules",     label: "Association Rules",     icon: Network, desc: "Items frequently bought together (Apriori)." },
];

function fmtMoney(v) {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (Math.abs(n) >= 1_000_000) return `₹${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
  return `₹${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function GrowthBadge({ value }) {
  if (value === null || value === undefined) return <span className="badge">—</span>;
  const v = Number(value);
  const Up = v > 0;
  const Icon = Up ? TrendingUp : TrendingDown;
  return (
    <span className={`badge ${Up ? "badge-up" : "badge-down"} inline-flex items-center gap-1`}>
      <Icon size={12} /> {v > 0 ? "+" : ""}{v.toFixed(1)}%
    </span>
  );
}

function PriorityBadge({ p }) {
  if (!p) return null;
  const map = { high: "badge-down", medium: "border-amber-400/40 text-amber-200", low: "badge-up" };
  return <span className={`badge ${map[p] || ""}`}>{p}</span>;
}

export default function Recommendations() {
  const [tab, setTab] = useState("products");
  const [data, setData] = useState({ products: null, customers: null, inventory: null });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setBusy(true); setErr(null);
    Promise.all([api.recProducts(8), api.recCustomers(12), api.recInventory(8)])
      .then(([products, customers, inventory]) => {
        setData({ products, customers, inventory });
      })
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  const anyAvailable = useMemo(
    () => data.products?.available || data.customers?.available || data.inventory?.available,
    [data]
  );

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!anyAvailable && !data.products && !data.customers && !data.inventory) {
    return <Loader label="Building recommendations..." />;
  }

  if (!anyAvailable) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Recommendation Engine</h1>
          <p className="text-[var(--text-muted)] text-sm">Momentum + collaborative filtering + Apriori</p>
        </header>
        <div className="card text-[var(--text-secondary)] text-sm">
          {data.products?.note || data.customers?.note || data.inventory?.note
            || "Need a product, customer, and revenue column to power recommendations."}
        </div>
      </div>
    );
  }

  const products = data.products;
  const customers = data.customers;
  const inventory = data.inventory;
  const cf = products?.collaborative_filtering || {};
  const rules = products?.association_rules || [];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Recommendation Engine</h1>
          <p className="text-[var(--text-muted)] text-sm">
            Collaborative filtering · Association rules (Apriori) · RFM-driven targeting
          </p>
        </div>
        <button className="btn" disabled={busy} onClick={load}>
          <RefreshCw size={16} className={busy ? "animate-spin" : ""} /> Re-run
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon, desc }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl border text-sm flex items-center gap-2 transition
              ${tab === id
                ? "bg-gradient-to-r from-brand-500/30 to-purple-500/20 border-brand-500/50 text-white"
                : "bg-[var(--input-bg)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--nav-hover)]"}`}
            title={desc}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab === "products" && products?.available && (
        <>
          <Section title="Promote These" subtitle="Strong MoM growth in revenue and/or units">
            <div className="overflow-auto scroll-thin">
              <table className="data">
                <thead>
                  <tr>
                    <th>Product</th><th>Revenue</th><th>Rev Growth</th><th>Units Growth</th><th>Score</th><th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {products.promote.length === 0 && (
                    <tr><td colSpan={6} className="text-[var(--text-muted)]">No products with strong growth this period.</td></tr>
                  )}
                  {products.promote.map((p, i) => (
                    <tr key={`${p.product}-${i}`}>
                      <td className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <Tag size={14} className="text-[var(--text-muted)]" /> {p.product}
                      </td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(p.revenue)}</td>
                      <td><GrowthBadge value={p.growth_pct} /></td>
                      <td><GrowthBadge value={p.growth_qty_pct} /></td>
                      <td><span className="badge badge-up">{Number(p.score).toFixed(1)}</span></td>
                      <td className="text-[var(--text-secondary)] text-xs">{p.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {products.decline?.length > 0 && (
            <Section title="Decline Watchlist" subtitle="Refreshing or discontinuing candidates">
              <div className="overflow-auto scroll-thin">
                <table className="data">
                  <thead>
                    <tr><th>Product</th><th>Revenue</th><th>Growth</th><th>Suggested Action</th></tr>
                  </thead>
                  <tbody>
                    {products.decline.map((p, i) => (
                      <tr key={`${p.product}-${i}`}>
                        <td className="font-semibold text-[var(--text-primary)]">{p.product}</td>
                        <td className="text-[var(--text-secondary)]">{fmtMoney(p.revenue)}</td>
                        <td><GrowthBadge value={p.growth_pct} /></td>
                        <td className="text-[var(--text-secondary)] text-xs">{p.action}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          <Section
            title="Collaborative Filtering"
            subtitle={`If a customer bought "${cf.seed_product || "—"}", they also bought…`}
            action={<span className="badge flex items-center gap-1"><Layers size={12} /> item-based cosine</span>}
          >
            {cf.similar?.length ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {cf.similar.map((s, i) => (
                  <div key={`${s.product}-${i}`} className="card border-[var(--border-color)]">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-[var(--text-primary)]">{s.product}</div>
                      <span className="badge">sim {Number(s.score).toFixed(2)}</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-[var(--input-bg)] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brand-500 to-purple-500"
                        style={{ width: `${Math.max(0, Math.min(1, s.score)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[var(--text-muted)] text-sm">Need richer customer × product data to surface similar items.</p>
            )}
          </Section>
        </>
      )}

      {tab === "products" && !products?.available && (
        <div className="card text-[var(--text-secondary)] text-sm">{products?.note || "Product recommendations unavailable."}</div>
      )}

      {tab === "customers" && customers?.available && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="kpi-card">
              <div className="text-xs text-[var(--text-muted)] uppercase">Win-back candidates</div>
              <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{customers.summary?.reactivate_count ?? 0}</div>
              <div className="text-[var(--text-muted)] text-xs mt-1">At Risk · Hibernating · Others</div>
            </div>
            <div className="kpi-card">
              <div className="text-xs text-[var(--text-muted)] uppercase">Upsell pool</div>
              <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{customers.summary?.upsell_count ?? 0}</div>
              <div className="text-[var(--text-muted)] text-xs mt-1">Loyal · Potential Loyalists</div>
            </div>
            <div className="kpi-card">
              <div className="text-xs text-[var(--text-muted)] uppercase">VIP / Reward pool</div>
              <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{customers.summary?.reward_count ?? 0}</div>
              <div className="text-[var(--text-muted)] text-xs mt-1">Champions · VIP</div>
            </div>
          </div>

          <Section title="Targeted Customers" subtitle="Personalized next-best-action per cohort">
            <div className="overflow-auto scroll-thin" style={{ maxHeight: 520 }}>
              <table className="data">
                <thead>
                  <tr><th>Customer</th><th>Segment</th><th>Spend</th><th>Orders</th><th>Recency</th><th>R/F/M</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {[...customers.reactivate, ...customers.upsell, ...customers.reward].map((c, i) => (
                    <tr key={`${c.customer}-${i}`}>
                      <td className="font-semibold text-[var(--text-primary)]">{c.customer}</td>
                      <td><span className="badge">{c.segment}</span></td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(c.monetary)}</td>
                      <td className="text-[var(--text-secondary)]">{c.frequency}</td>
                      <td className="text-[var(--text-muted)]">{c.recency_days !== null ? `${c.recency_days}d` : "—"}</td>
                      <td className="text-[var(--text-muted)] text-xs">
                        {c.r_score ?? "—"} / {c.f_score ?? "—"} / {c.m_score ?? "—"}
                      </td>
                      <td className="text-[var(--text-secondary)] text-xs">{c.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </>
      )}

      {tab === "customers" && !customers?.available && (
        <div className="card text-[var(--text-secondary)] text-sm">{customers?.note || "Customer recommendations unavailable."}</div>
      )}

      {tab === "inventory" && inventory?.available && (
        <>
          <Section title="Inventory Actions" subtitle="RESTOCK / REDUCE recommendations from velocity">
            <div className="overflow-auto scroll-thin">
              <table className="data">
                <thead>
                  <tr><th>Product</th><th>Action</th><th>Growth</th><th>Revenue</th><th>Share</th><th>Priority</th></tr>
                </thead>
                <tbody>
                  {inventory.actions.length === 0 && (
                    <tr><td colSpan={6} className="text-[var(--text-muted)]">No critical inventory actions — velocity is stable.</td></tr>
                  )}
                  {inventory.actions.map((a, i) => (
                    <tr key={`${a.product}-${i}`}>
                      <td className="font-semibold text-[var(--text-primary)]">{a.product}</td>
                      <td className="text-[var(--text-secondary)] flex items-center gap-2">
                        <ArrowRight size={14} className="text-[var(--text-muted)]" /> {a.action}
                      </td>
                      <td><GrowthBadge value={a.growth_pct} /></td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(a.revenue)}</td>
                      <td className="text-[var(--text-muted)]">{a.share_pct?.toFixed?.(1) ?? a.share_pct}%</td>
                      <td><PriorityBadge p={a.priority} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {inventory.concentration_risk?.length > 0 && (
            <Section title="Concentration Risk" subtitle="Single SKUs that drive an outsized share of revenue">
              <div className="overflow-auto scroll-thin">
                <table className="data">
                  <thead>
                    <tr><th>Product</th><th>Share</th><th>Revenue</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {inventory.concentration_risk.map((c, i) => (
                      <tr key={`${c.product}-${i}`}>
                        <td className="font-semibold text-[var(--text-primary)]">{c.product}</td>
                        <td><span className="badge badge-down">{c.share_pct?.toFixed?.(1) ?? c.share_pct}%</span></td>
                        <td className="text-[var(--text-secondary)]">{fmtMoney(c.revenue)}</td>
                        <td className="text-[var(--text-secondary)] text-xs">{c.action}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}
        </>
      )}

      {tab === "inventory" && !inventory?.available && (
        <div className="card text-[var(--text-secondary)] text-sm">{inventory?.note || "Inventory recommendations unavailable."}</div>
      )}

      {tab === "rules" && (
        <Section
          title="Association Rules"
          subtitle="Apriori · min support 0.02, min confidence 0.3 — top 15 by lift"
          action={<span className="badge flex items-center gap-1"><Network size={12} /> {rules.length} rules</span>}
        >
          {rules.length === 0 ? (
            <p className="text-[var(--text-muted)] text-sm">Not enough basket data to mine association rules. Upload a transactional dataset with customer + product columns.</p>
          ) : (
            <div className="overflow-auto scroll-thin">
              <table className="data">
                <thead>
                  <tr><th>If a customer buys…</th><th>…they're likely to buy</th><th>Support</th><th>Confidence</th><th>Lift</th></tr>
                </thead>
                <tbody>
                  {rules.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {r.antecedent.map((a, j) => <span key={j} className="badge">{a}</span>)}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {r.consequent.map((a, j) => <span key={j} className="badge badge-up">{a}</span>)}
                        </div>
                      </td>
                      <td className="text-[var(--text-secondary)]">{(r.support * 100).toFixed(1)}%</td>
                      <td className="text-[var(--text-secondary)]">{(r.confidence * 100).toFixed(1)}%</td>
                      <td><span className="badge">{Number(r.lift).toFixed(2)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <Sparkles size={14} className="text-purple-300" />
        Recommendations use momentum scoring, cosine-similarity collaborative filtering, and Apriori (with a hand-rolled fallback) for market-basket analysis.
      </div>
    </div>
  );
}
