import React, { useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
} from "recharts";
import { Sliders, TrendingUp, TrendingDown, DollarSign, ShoppingBag, Users, Loader2 } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import { DashboardSkeleton } from "../components/Skeleton.jsx";

const TOOLTIP_STYLE = { background: "var(--card-bg)", border: "1px solid var(--border-color)", borderRadius: 10 };

function SliderInput({ label, value, onChange, min = -50, max = 100, step = 5, icon: Icon, color }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
          <Icon size={14} className={color} />
          {label}
        </div>
        <span className={`text-sm font-bold ${value > 0 ? "text-emerald-400" : value < 0 ? "text-red-400" : "text-[var(--text-muted)]"}`}>
          {value > 0 ? "+" : ""}{value}%
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(to right, var(--brand-500, #4f6bff) ${pct}%, var(--input-bg) ${pct}%)`,
          }}
        />
        <div className="flex justify-between text-[10px] text-[var(--text-muted)] mt-0.5">
          <span>{min}%</span>
          <span>0%</span>
          <span>{max}%</span>
        </div>
      </div>
    </div>
  );
}

function DeltaBadge({ value, isCurrency }) {
  const isPositive = value > 0;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-bold ${isPositive ? "text-emerald-400" : value < 0 ? "text-red-400" : "text-[var(--text-muted)]"}`}>
      {isPositive ? <TrendingUp size={14} /> : value < 0 ? <TrendingDown size={14} /> : null}
      {isPositive ? "+" : ""}
      {isCurrency ? `₹${Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: 0 })}` : value.toLocaleString()}
    </span>
  );
}

export default function WhatIf() {
  const [priceChange, setPriceChange] = useState(0);
  const [volumeChange, setVolumeChange] = useState(0);
  const [costChange, setCostChange] = useState(0);
  const [customerChange, setCustomerChange] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const simulate = async () => {
    setErr(null);
    setBusy(true);
    try {
      const r = await api.whatif({
        price_change: priceChange,
        volume_change: volumeChange,
        cost_change: costChange,
        customer_change: customerChange,
      });
      setResult(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setPriceChange(0);
    setVolumeChange(0);
    setCostChange(0);
    setCustomerChange(0);
    setResult(null);
  };

  const isModified = priceChange !== 0 || volumeChange !== 0 || costChange !== 0 || customerChange !== 0;

  const chartData = result ? [
    { name: "Revenue", Baseline: result.baseline.total_revenue, Simulated: result.simulated.total_revenue },
    { name: "AOV", Baseline: result.baseline.avg_order_value, Simulated: result.simulated.avg_order_value },
  ] : [];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">What-If Scenario Simulator</h1>
          <p className="text-[var(--text-muted)] text-sm">
            Adjust parameters and see how they impact your business metrics in real time
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost btn text-sm" onClick={reset} disabled={!isModified && !result}>
            Reset
          </button>
          <button className="btn text-sm" onClick={simulate} disabled={busy || !isModified}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sliders size={16} />}
            Simulate
          </button>
        </div>
      </header>

      {err && (
        <div className="card text-red-400 text-sm">{err}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Section title="Adjust Parameters" subtitle="Drag sliders to set scenarios">
          <div className="space-y-6">
            <SliderInput
              label="Price Change"
              value={priceChange}
              onChange={setPriceChange}
              icon={DollarSign}
              color="text-blue-400"
            />
            <SliderInput
              label="Volume Change"
              value={volumeChange}
              onChange={setVolumeChange}
              icon={ShoppingBag}
              color="text-purple-400"
            />
            <SliderInput
              label="Customer Change"
              value={customerChange}
              onChange={setCustomerChange}
              icon={Users}
              color="text-emerald-400"
            />
            <SliderInput
              label="Cost Change"
              value={costChange}
              onChange={setCostChange}
              icon={TrendingUp}
              color="text-amber-400"
            />
          </div>
        </Section>

        <div className="lg:col-span-2 space-y-6">
          {result ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Baseline Revenue</div>
                  <div className="text-lg font-bold mt-1 text-[var(--text-primary)]">
                    ₹{result.baseline.total_revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Simulated Revenue</div>
                  <div className="text-lg font-bold mt-1 text-[var(--text-primary)]">
                    ₹{result.simulated.total_revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </div>
                  <DeltaBadge value={result.deltas.revenue_delta} isCurrency />
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Baseline AOV</div>
                  <div className="text-lg font-bold mt-1 text-[var(--text-primary)]">
                    ₹{result.baseline.avg_order_value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Simulated AOV</div>
                  <div className="text-lg font-bold mt-1 text-[var(--text-primary)]">
                    ₹{result.simulated.avg_order_value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </div>
                  <DeltaBadge value={result.deltas.aov_delta} isCurrency />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Orders</div>
                  <div className="text-lg font-bold mt-1 text-[var(--text-primary)]">
                    {result.simulated.total_orders.toLocaleString()}
                  </div>
                  <DeltaBadge value={result.deltas.orders_delta} />
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Customers</div>
                  <div className="text-lg font-bold mt-1 text-[var(--text-primary)]">
                    {result.simulated.unique_customers.toLocaleString()}
                  </div>
                  <DeltaBadge value={result.deltas.customers_delta} />
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Growth Impact</div>
                  <div className={`text-lg font-bold mt-1 ${result.deltas.growth_impact_pct >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {result.deltas.growth_impact_pct >= 0 ? "+" : ""}{result.deltas.growth_impact_pct.toFixed(1)}%
                  </div>
                </div>
                {result.forecast_impact && (
                  <div className="kpi-card">
                    <div className="text-xs text-[var(--text-muted)] uppercase">6mo Forecast Impact</div>
                    <div className={`text-lg font-bold mt-1 ${result.forecast_impact.change_pct >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {result.forecast_impact.change_pct >= 0 ? "+" : ""}{result.forecast_impact.change_pct.toFixed(1)}%
                    </div>
                  </div>
                )}
              </div>

              <Section title="Baseline vs Simulated" subtitle="Key metrics comparison">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={chartData}>
                    <CartesianGrid stroke="var(--chart-grid)" />
                    <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-muted)" }} />
                    <Bar dataKey="Baseline" fill="#4f6bff" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Simulated" fill="#a855f7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Section>
            </>
          ) : (
            <div className="card text-center py-16">
              <Sliders size={40} className="mx-auto text-[var(--text-muted)] mb-3 opacity-40" />
              <p className="text-[var(--text-secondary)] text-sm">Adjust the sliders and click Simulate</p>
              <p className="text-[var(--text-muted)] text-xs mt-1">See how price, volume, and customer changes affect your KPIs</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
