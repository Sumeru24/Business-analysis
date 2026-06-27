const BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { const body = await res.json(); msg = body.error || msg; } catch {}
    throw new Error(msg);
  }
  const ctype = res.headers.get("content-type") || "";
  if (ctype.includes("application/json")) return res.json();
  return res;
}

export const api = {
  health: () => request("/health"),
  dashboard: () => request("/dashboard"),
  analyze: () => request("/analyze"),
  forecast: (metric = "revenue", periods = 6) =>
    request(`/forecast?metric=${metric}&periods=${periods}`),
  forecastZoo: (metric = "revenue", periods = 6) =>
    request(`/forecast/zoo?metric=${metric}&periods=${periods}`),
  chat: (message, history = []) => request("/chat", { method: "POST", body: JSON.stringify({ message, history }) }),
  llmStatus: () => request("/llm/status"),
  report: () => request("/report"),
  reportPeriod: (period = "monthly") => request(`/report/period?period=${period}`),
  competitors: (industry = "retail") => request(`/competitors?industry=${industry}`),
  datasets: () => request("/datasets"),
  activate: (id) => request(`/datasets/${id}/activate`, { method: "POST" }),
  predict: (payload) => request("/predict", { method: "POST", body: JSON.stringify(payload) }),
  trainClassifier: (payload) =>
    request("/models/classification", { method: "POST", body: JSON.stringify(payload) }),
  trainRegressor: (payload) =>
    request("/models/regression", { method: "POST", body: JSON.stringify(payload) }),
  upload: async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${BASE}/upload`, { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload failed");
    return data;
  },
  reportDownloadUrl: () => `${BASE}/report/download`,
  reportPeriodDownloadUrl: (period = "monthly") => `${BASE}/report/period/download?period=${period}`,

  // Segments / RFM
  segmentsRfm: () => request("/segments/rfm"),
  segmentCustomers: (segmentName) =>
    request(`/segments/rfm/${encodeURIComponent(segmentName)}/customers`),
  segmentsClusters: (k = 4) => request(`/segments/clusters?k=${k}`),

  // Automated insights
  insights: () => request("/insights"),

  // Recommendations
  recProducts: (n = 5) => request(`/recommendations/products?n=${n}`),
  recCustomers: (n = 10) => request(`/recommendations/customers?n=${n}`),
  recInventory: (n = 5) => request(`/recommendations/inventory?n=${n}`),

  // CLV
  clvRfm: (n = 200) => request(`/clv/rfm?n=${n}`),
  clvPredict: (n = 50) => request(`/clv/predict?n=${n}`),
  clvSegments: (k = 4) => request(`/clv/segments?k=${k}`),

  // Advanced visualizations
  vizHeatmap: () => request("/viz/heatmap"),
  vizTreemap: () => request("/viz/treemap"),
  vizSankey: (n = 6) => request(`/viz/sankey?n=${n}`),
  vizGeo: () => request("/viz/geo"),
  vizFunnel: () => request("/viz/funnel"),
  vizWaterfall: () => request("/viz/waterfall"),

  // Data Source Connectors
  connectPaste: (csv_text, name) =>
    request("/connect/paste", { method: "POST", body: JSON.stringify({ csv_text, name }) }),
  connectSheets: (url) =>
    request("/connect/sheets", { method: "POST", body: JSON.stringify({ url }) }),
  connectDatabase: (connection_string, query, name) =>
    request("/connect/database", { method: "POST", body: JSON.stringify({ connection_string, query, name }) }),
  connectApi: (url, { name, headers, json_path, method, body } = {}) =>
    request("/connect/api", { method: "POST", body: JSON.stringify({ url, name, headers, json_path, method, body }) }),
  sources: () => request("/sources"),
  refreshSource: (id) => request(`/sources/${id}/refresh`, { method: "POST" }),
  deleteSource: (id) => request(`/sources/${id}`, { method: "DELETE" }),
  loadSample: () => request("/sources/sample", { method: "POST" }),

  // Natural Language Data Explorer
  explore: (question) => request("/explore", { method: "POST", body: JSON.stringify({ question }) }),

  // What-If Scenario Simulator
  whatif: (params) => request("/whatif", { method: "POST", body: JSON.stringify(params) }),
};
