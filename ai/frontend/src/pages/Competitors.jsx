import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { Target, TrendingUp, AlertCircle, Lightbulb, Shield } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const INDUSTRIES = ["retail", "saas", "ecommerce", "services", "wholesale"];

export default function Competitors() {
  const [industry, setIndustry] = useState("retail");
  const [data, setData] = useState(null);
  const [err, setErr]   = useState(null);

  const load = (ind = industry) => {
    setData(null);
    api.competitors(ind).then(setData).catch((e) => setErr(e.message));
  };

  useEffect(() => { load(); }, []);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!data) return <Loader label="Analyzing market position..." />;

  const b = data.benchmark;
  const radar = [
    { metric: "AOV",        you: Math.min(150, (b.your_aov / b.industry_aov) * 100 || 0),    industry: 100 },
    { metric: "Growth",     you: Math.min(150, ((b.your_growth_pct + 10) / (b.industry_growth_pct + 10)) * 100), industry: 100 },
    { metric: "Percentile", you: b.percentile,  industry: 50 },
    { metric: "Market fit", you: 70 + (b.growth_gap > 0 ? 20 : -10), industry: 75 },
    { metric: "Brand pull", you: 60 + (b.percentile - 50) / 2, industry: 70 },
  ];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Market & Competitor Analysis</h1>
          <p className="text-[var(--text-muted)] text-sm">Industry benchmarks & SWOT signal</p>
        </div>
        <select className="input w-48" value={industry}
                onChange={(e) => { setIndustry(e.target.value); load(e.target.value); }}>
          {INDUSTRIES.map((i) => <option key={i} value={i}>{i.charAt(0).toUpperCase() + i.slice(1)}</option>)}
        </select>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Your AOV</div>
          <div className="text-xl sm:text-2xl font-bold mt-1">₹{b.your_aov}</div>
          <div className="text-xs text-[var(--text-muted)]">Industry: ${b.industry_aov}</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Your Growth</div>
          <div className="text-xl sm:text-2xl font-bold mt-1">{b.your_growth_pct}%</div>
          <div className="text-xs text-[var(--text-muted)]">Industry: {b.industry_growth_pct}%</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">AOV Gap</div>
          <div className={`text-xl sm:text-2xl font-bold mt-1 ${b.aov_gap >= 0 ? "text-green-300" : "text-red-300"}`}>
            {b.aov_gap >= 0 ? "+" : ""}{b.aov_gap}
          </div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Market Percentile</div>
          <div className="text-xl sm:text-2xl font-bold mt-1">{b.percentile}<span className="text-sm text-[var(--text-muted)]">th</span></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Competitive Radar" subtitle="Your business vs. industry benchmark">
          <ResponsiveContainer width="100%" height={320}>
            <RadarChart data={radar}>
              <PolarGrid stroke="#ffffff20" />
              <PolarAngleAxis dataKey="metric" stroke="#aab1c5" fontSize={11}/>
              <PolarRadiusAxis stroke="#aab1c5" fontSize={10}/>
              <Radar name="You"      dataKey="you"      stroke="#4f6bff" fill="#4f6bff" fillOpacity={0.5}/>
              <Radar name="Industry" dataKey="industry" stroke="#a855f7" fill="#a855f7" fillOpacity={0.3}/>
              <Tooltip contentStyle={{ background: "#1a1f37", border: "1px solid #ffffff22", borderRadius: 10 }} />
            </RadarChart>
          </ResponsiveContainer>
        </Section>

        <Section title="Competitors Market Share" subtitle={`${data.industry} category`}>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={data.competitors} layout="vertical">
              <CartesianGrid stroke="#ffffff10"/>
              <XAxis type="number" stroke="#aab1c5" fontSize={11}/>
              <YAxis type="category" dataKey="name" stroke="#aab1c5" fontSize={11} width={130}/>
              <Tooltip contentStyle={{ background: "#1a1f37", border: "1px solid #ffffff22", borderRadius: 10 }}/>
              <Bar dataKey="marketShare" fill="#22c55e" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Section>
      </div>

      <Section title="SWOT Analysis" subtitle="Strengths, weaknesses, opportunities and threats">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { key: "strengths",     title: "Strengths",     icon: TrendingUp,  color: "text-green-300" },
            { key: "weaknesses",    title: "Weaknesses",    icon: AlertCircle, color: "text-yellow-300" },
            { key: "opportunities", title: "Opportunities", icon: Lightbulb,   color: "dark:text-brand-100 text-brand-600" },
            { key: "threats",       title: "Threats",       icon: Shield,      color: "text-red-300" },
          ].map(({ key, title, icon: Icon, color }) => (
            <div key={key} className="card">
              <div className={`flex items-center gap-2 font-semibold ${color}`}>
                <Icon size={16}/> {title}
              </div>
              <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                {(data.swot[key] || []).map((s, i) => (
                  <li key={i} className="flex gap-2"><span className="text-[var(--text-muted)]">•</span><span>{s}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
