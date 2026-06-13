import React, { useEffect, useMemo, useState } from "react";
import {
  Network, Grid3x3, Boxes, GitBranch, Globe2, Filter, Layers,
  RefreshCw, Sparkles, ArrowDown, ArrowUp, MapPin,
} from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const TABS = [
  { id: "heatmap",   label: "Heatmap",     icon: Grid3x3 },
  { id: "treemap",   label: "Treemap",     icon: Boxes },
  { id: "sankey",    label: "Sankey",      icon: GitBranch },
  { id: "geo",       label: "Geographic",  icon: Globe2 },
  { id: "funnel",    label: "Funnel",      icon: Filter },
  { id: "waterfall", label: "Waterfall",   icon: Layers },
];

/* ---------------------------------------------------------------- */
/* Heatmap                                                          */
/* ---------------------------------------------------------------- */
function Heatmap({ data }) {
  if (!data?.available) {
    return <p className="text-[var(--text-muted)] text-sm">{data?.note || "Heatmap unavailable."}</p>;
  }
  const { columns, matrix, title } = data;
  const n = matrix.length;
  const cell = 56;
  const padding = 110;
  const width  = padding + n * cell;
  const height = padding + n * cell;

  // Color: red (neg) -> grey (0) -> blue (pos). Use diverging scale.
  const color = (v) => {
    if (v === null || v === undefined || Number.isNaN(v)) return "rgba(255,255,255,0.04)";
    const x = Math.max(-1, Math.min(1, v));
    if (x >= 0) {
      const a = x; // 0..1
      return `rgba(79, 107, 255, ${0.15 + a * 0.75})`;
    } else {
      const a = -x;
      return `rgba(239, 68, 68, ${0.15 + a * 0.75})`;
    }
  };

  return (
    <div className="overflow-auto scroll-thin">
      <svg width={width} height={height} className="block">
        {title && <text x={padding / 2} y={20} fill="#aab1c5" fontSize={12} textAnchor="middle">{title}</text>}
        {/* Column labels */}
        {columns.map((c, j) => (
          <text
            key={`c-${j}`}
            x={padding + j * cell + cell / 2}
            y={padding - 8}
            fill="#aab1c5"
            fontSize={11}
            textAnchor="end"
            transform={`rotate(-45 ${padding + j * cell + cell / 2} ${padding - 8})`}
          >
            {c.length > 16 ? c.slice(0, 14) + "…" : c}
          </text>
        ))}
        {/* Row labels */}
        {columns.map((r, i) => (
          <text
            key={`r-${i}`}
            x={padding - 8}
            y={padding + i * cell + cell / 2 + 4}
            fill="#aab1c5"
            fontSize={11}
            textAnchor="end"
          >
            {r.length > 16 ? r.slice(0, 14) + "…" : r}
          </text>
        ))}
        {/* Cells */}
        {matrix.map((row, i) =>
          row.map((v, j) => (
            <g key={`${i}-${j}`}>
              <rect
                x={padding + j * cell + 1}
                y={padding + i * cell + 1}
                width={cell - 2}
                height={cell - 2}
                rx={6}
                fill={color(v)}
                stroke="rgba(255,255,255,0.04)"
              >
                <title>{`${columns[i]} ↔ ${columns[j]}: ${v}`}</title>
              </rect>
              <text
                x={padding + j * cell + cell / 2}
                y={padding + i * cell + cell / 2 + 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={i === j ? 700 : 500}
                fill={Math.abs(v) > 0.5 ? "white" : "rgba(230,233,242,0.9)"}
              >
                {Number(v).toFixed(2)}
              </text>
            </g>
          ))
        )}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Treemap (squarified)                                             */
/* ---------------------------------------------------------------- */
function squarify(items, x, y, w, h) {
  // items: [{name, value, color, children?}]
  const total = items.reduce((s, it) => s + it.value, 0) || 1;
  const result = [];
  const horizontal = w >= h;

  const layout = (arr, x0, y0, w0, h0) => {
    if (!arr.length || w0 <= 0 || h0 <= 0) return;
    if (arr.length === 1) {
      result.push({ ...arr[0], x: x0, y: y0, w: w0, h: h0 });
      return;
    }
    const sum = arr.reduce((s, it) => s + it.value, 0) || 1;
    const horizontalLayout = w0 >= h0;
    let bestRatio = Infinity;
    let split = 1;
    for (let i = 1; i < arr.length; i++) {
      const a = arr.slice(0, i);
      const b = arr.slice(i);
      const sumA = a.reduce((s, it) => s + it.value, 0);
      const sumB = b.reduce((s, it) => s + it.value, 0);
      const wA = horizontalLayout ? (sumA / sum) * w0 : w0;
      const hA = horizontalLayout ? h0 : (sumA / sum) * h0;
      const wB = horizontalLayout ? (sumB / sum) * w0 : w0;
      const hB = horizontalLayout ? h0 : (sumB / sum) * h0;
      const ratio = Math.max(wA / hA, hA / wA) + Math.max(wB / hB, hB / wB);
      if (ratio < bestRatio) {
        bestRatio = ratio;
        split = i;
      }
    }
    const left = arr.slice(0, split);
    const right = arr.slice(split);
    const sumL = left.reduce((s, it) => s + it.value, 0);
    if (horizontalLayout) {
      const wL = (sumL / sum) * w0;
      layout(left, x0, y0, wL, h0);
      layout(right, x0 + wL, y0, w0 - wL, h0);
    } else {
      const hL = (sumL / sum) * h0;
      layout(left, x0, y0, w0, hL);
      layout(right, x0, y0 + hL, w0, h0 - hL);
    }
  };

  layout(items.slice().sort((a, b) => b.value - a.value), x, y, w, h);
  return result;
}

function Treemap({ data, height = 420 }) {
  if (!data?.available) {
    return <p className="text-[var(--text-muted)] text-sm">{data?.note || "Treemap unavailable."}</p>;
  }
  const palette = ["#4f6bff", "#a855f7", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#84cc16", "#0ea5e9", "#f97316"];
  const W = 900;
  const H = height;

  // Render: outer rectangle is the root, children are first-level (categories)
  // each child has sub-children (products). Lay out children in a row horizontally.
  const rootChildren = data.children || [];
  const total = rootChildren.reduce((s, c) => s + c.value, 0) || 1;

  let xCursor = 0;
  const laidOut = [];
  for (const cat of rootChildren) {
    const w = (cat.value / total) * W;
    const subItems = (cat.children || []).map((p, i) => ({
      name: p.name,
      value: p.value,
      color: palette[i % palette.length],
    }));
    const subLaid = squarify(subItems, xCursor, 0, w, H);
    laidOut.push({ name: cat.name, value: cat.value, x: xCursor, y: 0, w, h: H, color: "transparent", children: subLaid });
    xCursor += w;
  }

  return (
    <div className="overflow-auto scroll-thin">
      <svg width={W} height={H + 40} className="block">
        <g>
          {laidOut.map((cat, idx) => {
            const catColor = palette[idx % palette.length];
            return (
              <g key={`cat-${idx}`}>
                {cat.children.map((sub, j) => (
                  <g key={`sub-${idx}-${j}`}>
                    <rect
                      x={sub.x + 2}
                      y={sub.y + 2}
                      width={Math.max(0, sub.w - 4)}
                      height={Math.max(0, sub.h - 4)}
                      fill={sub.color}
                      fillOpacity={0.85}
                      stroke="rgba(11,16,32,0.6)"
                      strokeWidth={1}
                      rx={4}
                    >
                      <title>{`${cat.name} → ${sub.name}: ${sub.value.toLocaleString()}`}</title>
                    </rect>
                    {sub.w > 60 && sub.h > 28 && (
                      <text
                        x={sub.x + 8}
                        y={sub.y + 18}
                        fill="white"
                        fontSize={11}
                        fontWeight={600}
                        style={{ pointerEvents: "none" }}
                      >
                        {sub.name.length > Math.floor(sub.w / 7) ? sub.name.slice(0, Math.max(4, Math.floor(sub.w / 7) - 1)) + "…" : sub.name}
                      </text>
                    )}
                    {sub.w > 60 && sub.h > 46 && (
                      <text
                        x={sub.x + 8}
                        y={sub.y + 34}
                        fill="rgba(255,255,255,0.85)"
                        fontSize={10}
                        style={{ pointerEvents: "none" }}
                      >
                        ${sub.value.toLocaleString()}
                      </text>
                    )}
                  </g>
                ))}
                {/* Category label band on top */}
                <rect
                  x={cat.x}
                  y={cat.y}
                  width={cat.w}
                  height={20}
                  fill={catColor}
                  fillOpacity={0.4}
                />
                <text
                  x={cat.x + 6}
                  y={cat.y + 14}
                  fill="white"
                  fontSize={11}
                  fontWeight={700}
                  style={{ pointerEvents: "none" }}
                >
                  {cat.name}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Sankey                                                           */
/* ---------------------------------------------------------------- */
function Sankey({ data }) {
  if (!data?.available) {
    return <p className="text-[var(--text-muted)] text-sm">{data?.note || "Sankey unavailable."}</p>;
  }
  const nodes = data.nodes || [];
  const links = data.links || [];
  if (!nodes.length || !links.length) {
    return <p className="text-[var(--text-muted)] text-sm">No flow data to render.</p>;
  }

  const W = 900;
  const H = 360;
  const nodeWidth = 14;
  const marginX = 12;

  // Group nodes by prefix to assign columns
  const cols = new Set();
  nodes.forEach((n) => {
    if (n.name.startsWith("📍")) cols.add(0);
    else if (n.name.startsWith("📦")) cols.add(1);
    else cols.add(2);
  });
  const colCount = 3;
  const colW = (W - marginX * 2 - nodeWidth * colCount) / Math.max(1, colCount - 1);
  const nodeX = (n) => {
    if (n.name.startsWith("📍")) return marginX;
    if (n.name.startsWith("📦")) return marginX + nodeWidth + colW;
    return marginX + (nodeWidth + colW) * 2;
  };

  // Compute total flow per node (for height)
  const flow = nodes.map(() => 0);
  links.forEach((l) => {
    flow[l.source] += l.value;
    flow[l.target] += l.value;
  });
  const maxFlow = Math.max(...flow, 1);
  const scaleY = (H - 20) / maxFlow;

  // Position node centers cumulatively
  const nodeY = new Array(nodes.length).fill(0);
  const usedByCol = { 0: [], 1: [], 2: [] };
  nodes.forEach((n, i) => {
    if (n.name.startsWith("📍")) usedByCol[0].push(i);
    else if (n.name.startsWith("📦")) usedByCol[1].push(i);
    else usedByCol[2].push(i);
  });
  Object.entries(usedByCol).forEach(([c, list]) => {
    let y = 10;
    list.forEach((i) => {
      const h = Math.max(6, flow[i] * scaleY);
      nodeY[i] = y + h / 2;
      y += h + 4;
    });
  });

  // Color per source column
  const colorForNode = (i) => {
    if (nodes[i].name.startsWith("📍")) return "#4f6bff";
    if (nodes[i].name.startsWith("📦")) return "#a855f7";
    return "#22c55e";
  };

  return (
    <div className="overflow-auto scroll-thin">
      <svg width={W} height={H + 60} className="block">
        <defs>
          {[0, 1, 2].map((c) => (
            <linearGradient key={c} id={`sank-grad-${c}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={["#4f6bff", "#a855f7", "#22c55e"][c]} stopOpacity={0.55} />
              <stop offset="100%" stopColor={["#a855f7", "#22c55e", "#4f6bff"][c]} stopOpacity={0.55} />
            </linearGradient>
          ))}
        </defs>
        {links.map((l, i) => {
          const x0 = nodeX(nodes[l.source]) + nodeWidth;
          const x1 = nodeX(nodes[l.target]);
          const y0 = nodeY[l.source];
          const y1 = nodeY[l.target];
          const cpx = (x0 + x1) / 2;
          const path = `M ${x0} ${y0} C ${cpx} ${y0}, ${cpx} ${y1}, ${x1} ${y1}`;
          const colSrc = nodes[l.source].name.startsWith("📍") ? 0
                       : nodes[l.source].name.startsWith("📦") ? 1 : 2;
          return (
            <path
              key={i}
              d={path}
              fill="none"
              stroke={`url(#sank-grad-${colSrc})`}
              strokeWidth={Math.max(1, Math.sqrt(l.value) / 8)}
              strokeOpacity={0.7}
            >
              <title>{`${nodes[l.source].name} → ${nodes[l.target].name}: ${l.value.toLocaleString()}`}</title>
            </path>
          );
        })}
        {nodes.map((n, i) => {
          const x = nodeX(n);
          const h = Math.max(6, flow[i] * scaleY);
          const y = nodeY[i] - h / 2;
          return (
            <g key={`n-${i}`}>
              <rect x={x} y={y} width={nodeWidth} height={h} fill={colorForNode(i)} rx={2} />
              <text
                x={x + (n.name.startsWith("📦") || (!n.name.startsWith("📍") && !n.name.startsWith("📦")) ? -6 : nodeWidth + 6)}
                y={y + h / 2 + 4}
                textAnchor={n.name.startsWith("📦") || (!n.name.startsWith("📍") && !n.name.startsWith("📦")) ? "end" : "start"}
                fill="white"
                fontSize={11}
                style={{ pointerEvents: "none" }}
              >
                {n.name.length > 22 ? n.name.slice(0, 20) + "…" : n.name}
              </text>
            </g>
          );
        })}
        <g transform={`translate(0 ${H + 30})`}>
          <text x={marginX + 6} y={12} fill="#aab1c5" fontSize={11}>Region</text>
          <text x={marginX + nodeWidth + colW + 6} y={12} fill="#aab1c5" fontSize={11}>Category</text>
          <text x={marginX + (nodeWidth + colW) * 2 + 6} y={12} fill="#aab1c5" fontSize={11}>Product</text>
        </g>
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Geographic bubble map (equirectangular projection)               */
/* ---------------------------------------------------------------- */
function GeoMap({ data }) {
  if (!data?.available) {
    return (
      <div>
        <p className="text-[var(--text-muted)] text-sm">{data?.note || "Geographic map unavailable."}</p>
        {data?.note?.includes("Recognized") && (
          <p className="text-[var(--text-muted)] text-xs mt-1">Try naming your region column to one of the supported values (e.g. APAC, North, South, USA, UK, Germany…).</p>
        )}
      </div>
    );
  }
  const points = data.points || [];
  const W = 900;
  const H = 380;
  // Equirectangular: lng(-180..180) -> 0..W, lat(90..-90) -> 0..H
  const proj = (lat, lng) => ({
    x: ((lng + 180) / 360) * W,
    y: ((90 - lat) / 180) * H,
  });

  return (
    <div className="overflow-auto scroll-thin">
      <svg width={W} height={H} className="block">
        <defs>
          <linearGradient id="geo-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#0b1020" />
            <stop offset="100%" stopColor="#1a1f37" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill="url(#geo-bg)" />
        {/* Simplified world grid */}
        {Array.from({ length: 7 }).map((_, i) => (
          <line key={`g-h-${i}`} x1={0} y1={(i + 1) * (H / 8)} x2={W} y2={(i + 1) * (H / 8)} stroke="rgba(255,255,255,0.04)" />
        ))}
        {Array.from({ length: 11 }).map((_, i) => (
          <line key={`g-v-${i}`} x1={(i + 1) * (W / 12)} y1={0} x2={(i + 1) * (W / 12)} y2={H} stroke="rgba(255,255,255,0.04)" />
        ))}

        {/* Bubbles */}
        {points.map((p, i) => {
          const { x, y } = proj(p.lat, p.lng);
          const r = 8 + Math.sqrt(p.intensity || 0) * 36;
          return (
            <g key={`pt-${i}`}>
              <circle cx={x} cy={y} r={r} fill="#4f6bff" fillOpacity={0.15}>
                <animate attributeName="r" values={`${r};${r + 6};${r}`} dur="3s" repeatCount="indefinite" />
                <animate attributeName="fill-opacity" values="0.05;0.20;0.05" dur="3s" repeatCount="indefinite" />
              </circle>
              <circle cx={x} cy={y} r={Math.max(3, r * 0.4)} fill="#4f6bff" fillOpacity={0.85} stroke="white" strokeOpacity={0.4} />
              <text x={x} y={y - r - 6} textAnchor="middle" fill="white" fontSize={11} fontWeight={600}>
                {p.region}
              </text>
              <text x={x} y={y - r - 18} textAnchor="middle" fill="#aab1c5" fontSize={10}>
                ${p.revenue.toLocaleString()}
              </text>
              <title>{`${p.region} · ${p.orders} orders · ${p.customers} customers · ₹${p.revenue.toLocaleString()}`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Funnel                                                           */
/* ---------------------------------------------------------------- */
function Funnel({ data }) {
  if (!data?.available) {
    return <p className="text-[var(--text-muted)] text-sm">{data?.note || "Funnel unavailable."}</p>;
  }
  const steps = data.steps || [];
  const max = Math.max(...steps.map((s) => s.value), 1);
  return (
    <div className="space-y-3">
      {steps.map((s, i) => {
        const w = (s.value / max) * 100;
        const next = steps[i + 1];
        const dropoff = next ? ((s.value - next.value) / Math.max(1, s.value)) * 100 : 0;
        return (
          <div key={i}>
            <div className="flex items-center justify-between text-sm mb-1">
              <div className="text-[var(--text-secondary)] font-medium">{s.name}</div>
              <div className="text-[var(--text-muted)] text-xs">
                <span className="text-[var(--text-primary)] font-semibold">{s.value.toLocaleString()}</span>
                <span className="ml-2 text-[var(--text-muted)]">{s.pct}%</span>
                {next && dropoff > 0 && (
                  <span className="ml-2 badge badge-down">−{dropoff.toFixed(1)}%</span>
                )}
              </div>
            </div>
            <div className="h-9 w-full bg-[var(--input-bg)] rounded-md overflow-hidden">
              <div
                className="h-full rounded-md flex items-center px-3"
                style={{
                  width: `${Math.max(6, w)}%`,
                  background: "linear-gradient(90deg, #4f6bff, #a855f7)",
                }}
              >
                <span className="text-[11px] text-[var(--text-secondary)] font-semibold">{s.pct}%</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Waterfall                                                        */
/* ---------------------------------------------------------------- */
function Waterfall({ data }) {
  if (!data?.available) {
    return <p className="text-[var(--text-muted)] text-sm">{data?.note || "Waterfall unavailable."}</p>;
  }
  const items = data.items || [];
  if (!items.length) return <p className="text-[var(--text-muted)] text-sm">No waterfall data.</p>;

  // Build bridge: start at first total, add deltas to running total.
  let running = 0;
  const bars = items.map((it) => {
    if (it.type === "total") {
      running = it.value;
      return { ...it, start: 0, end: it.value, barH: Math.abs(it.value) };
    }
    const start = running;
    const end = running + it.value;
    return { ...it, start: Math.min(start, end), end: Math.max(start, end), barH: Math.abs(it.value), running: end };
  });
  // Update running totals for next iteration
  let r2 = 0;
  items.forEach((it) => {
    if (it.type === "total") r2 = it.value;
    else r2 += it.value;
  });
  // Reassign running cumulatively for the chart
  let cum = 0;
  bars.forEach((b) => {
    if (b.type === "total") {
      cum = b.value;
      b.cumEnd = b.value;
    } else {
      b.cumStart = cum;
      cum += b.value;
      b.cumEnd = cum;
    }
  });

  const maxV = Math.max(...bars.map((b) => b.cumEnd || 0), 1);
  const minV = Math.min(0, ...bars.map((b) => b.cumStart || 0));
  const range = maxV - minV || 1;
  const W = Math.max(700, bars.length * 90);
  const H = 280;
  const padL = 60, padR = 30, padT = 20, padB = 60;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const barW = Math.min(60, (innerW / bars.length) * 0.7);
  const stepX = innerW / bars.length;

  const yFor = (v) => padT + innerH - ((v - minV) / range) * innerH;

  return (
    <div className="overflow-auto scroll-thin">
      <svg width={W} height={H} className="block">
        {/* Axis */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke="rgba(255,255,255,0.15)" />
        <line x1={padL} y1={padT + innerH} x2={padL + innerW} y2={padT + innerH} stroke="rgba(255,255,255,0.15)" />
        {/* Zero line */}
        <line x1={padL} y1={yFor(0)} x2={padL + innerW} y2={yFor(0)} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" />
        {/* Y gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((p, i) => {
          const v = minV + p * range;
          return (
            <g key={`gl-${i}`}>
              <line x1={padL} y1={yFor(v)} x2={padL + innerW} y2={yFor(v)} stroke="rgba(255,255,255,0.05)" />
              <text x={padL - 6} y={yFor(v) + 3} textAnchor="end" fill="#aab1c5" fontSize={10}>
                ${(v / 1000).toFixed(1)}K
              </text>
            </g>
          );
        })}

        {bars.map((b, i) => {
          const cx = padL + i * stepX + (stepX - barW) / 2;
          const color = b.type === "total" ? "#4f6bff"
                       : b.direction === "up" ? "#22c55e"
                       : "#ef4444";
          let yTop, h;
          if (b.type === "total") {
            yTop = yFor(b.value);
            h = padT + innerH - yTop;
          } else {
            const y0 = yFor(b.cumStart);
            const y1 = yFor(b.cumEnd);
            yTop = Math.min(y0, y1);
            h = Math.abs(y0 - y1);
          }
          return (
            <g key={`wf-${i}`}>
              <rect
                x={cx}
                y={yTop}
                width={barW}
                height={Math.max(2, h)}
                fill={color}
                fillOpacity={0.85}
                rx={3}
              >
                <title>{`${b.name}: ${b.type === "total" ? "" : (b.direction === "up" ? "+" : "")}${b.value.toLocaleString()}`}</title>
              </rect>
              {b.type !== "total" && (
                <text x={cx + barW / 2} y={yTop - 4} textAnchor="middle" fill={color} fontSize={10} fontWeight={600}>
                  {b.direction === "up" ? "+" : "−"}${Math.abs(b.value).toLocaleString()}
                </text>
              )}
              <text
                x={cx + barW / 2}
                y={padT + innerH + 16}
                textAnchor="middle"
                fill="#aab1c5"
                fontSize={10}
                transform={`rotate(-25 ${cx + barW / 2} ${padT + innerH + 16})`}
              >
                {b.name.length > 12 ? b.name.slice(0, 11) + "…" : b.name}
              </text>
            </g>
          );
        })}

        {/* Connectors */}
        {bars.map((b, i) => {
          if (i === 0) return null;
          const prev = bars[i - 1];
          const yPrev = b.type === "total" ? yFor(prev.value) : yFor(prev.cumEnd ?? prev.value);
          const yCur = b.type === "total" ? yFor(b.value) : yFor(b.cumStart ?? 0);
          const x1 = padL + (i - 1) * stepX + (stepX - barW) / 2 + barW;
          const x2 = padL + i * stepX + (stepX - barW) / 2;
          return (
            <line key={`ln-${i}`} x1={x1} y1={yPrev} x2={x2} y2={yCur} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Page                                                             */
/* ---------------------------------------------------------------- */
export default function Visualizations() {
  const [tab, setTab] = useState("heatmap");
  const [n, setN] = useState(6);
  const [viz, setViz] = useState({ heatmap: null, treemap: null, sankey: null, geo: null, funnel: null, waterfall: null });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = (sankeyN = n) => {
    setBusy(true); setErr(null);
    Promise.all([
      api.vizHeatmap(),
      api.vizTreemap(),
      api.vizSankey(sankeyN),
      api.vizGeo(),
      api.vizFunnel(),
      api.vizWaterfall(),
    ]).then(([heatmap, treemap, sankey, geo, funnel, waterfall]) => {
      setViz({ heatmap, treemap, sankey, geo, funnel, waterfall });
    }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  const onSankeyN = (val) => {
    setN(val);
    setBusy(true);
    api.vizSankey(val).then((r) => setViz((v) => ({ ...v, sankey: r })))
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!viz.heatmap) return <Loader label="Loading advanced visualizations..." />;

  const titles = {
    heatmap:   { title: "Correlation Heatmap",     desc: "Pairwise correlation between numeric features.", icon: Grid3x3 },
    treemap:   { title: "Revenue Treemap",         desc: "Category → product hierarchy sized by revenue.", icon: Boxes },
    sankey:    { title: "Sankey Flow",             desc: "Region → category → product flow.",             icon: GitBranch },
    geo:       { title: "Geographic Map",          desc: "Revenue bubbles by region/country.",            icon: Globe2 },
    funnel:    { title: "Conversion Funnel",       desc: "Customer progression from buyer to champion.",   icon: Filter },
    waterfall: { title: "Revenue Waterfall",       desc: "Bridge: prior month → category deltas → this month.", icon: Layers },
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Advanced Visualizations</h1>
          <p className="text-[var(--text-muted)] text-sm">Heatmap · Treemap · Sankey · Geographic · Funnel · Waterfall</p>
        </div>
        <div className="flex items-center gap-2">
          {tab === "sankey" && (
            <select className="input w-32" value={n} onChange={(e) => onSankeyN(Number(e.target.value))}>
              {[4, 6, 8, 10, 12].map((x) => <option key={x} value={x}>top {x}</option>)}
            </select>
          )}
          <button className="btn" disabled={busy} onClick={() => load()}>
            <RefreshCw size={16} className={busy ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl border text-sm flex items-center gap-2 transition
              ${tab === id
                ? "bg-gradient-to-r from-brand-500/30 to-purple-500/20 border-brand-500/50 text-white"
                : "bg-[var(--input-bg)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--nav-hover)]"}`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {(() => {
        const meta = titles[tab];
        const Icon = meta.icon;
        return (
          <Section
            title={
              <div className="flex items-center gap-2">
                <Icon size={16} className="dark:text-brand-100 text-brand-600" /> {meta.title}
              </div>
            }
            subtitle={meta.desc}
          >
            {tab === "heatmap"   && <Heatmap   data={viz.heatmap} />}
            {tab === "treemap"   && <Treemap   data={viz.treemap} />}
            {tab === "sankey"    && <Sankey    data={viz.sankey} />}
            {tab === "geo"       && <GeoMap    data={viz.geo} />}
            {tab === "funnel"    && <Funnel    data={viz.funnel} />}
            {tab === "waterfall" && <Waterfall data={viz.waterfall} />}
          </Section>
        );
      })()}

      {tab === "waterfall" && viz.waterfall?.title && (
        <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
          <ArrowUp size={12} className="text-emerald-300" />
          <ArrowDown size={12} className="text-red-300" />
          {viz.waterfall.title}
        </div>
      )}

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <Sparkles size={14} className="text-purple-300" />
        All visualizations are computed on the active dataset. Geographic map only renders for recognized region/country names.
      </div>
    </div>
  );
}
