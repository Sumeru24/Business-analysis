import React, { useEffect, useRef, useState } from "react";
import { UploadCloud, FileText, CheckCircle2 } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";

export default function UploadPage() {
  const [datasets, setDatasets] = useState([]);
  const [activeId, setActiveId]  = useState(null);
  const [busy, setBusy]          = useState(false);
  const [last, setLast]          = useState(null);
  const [err, setErr]            = useState(null);
  const dropRef = useRef(null);

  const refresh = () =>
    api.datasets().then((r) => { setDatasets(r.datasets); setActiveId(r.active); });

  useEffect(() => { refresh(); }, []);

  const handleFile = async (file) => {
    if (!file) return;
    setErr(null); setBusy(true);
    try {
      const r = await api.upload(file);
      setLast(r);
      await refresh();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl sm:text-2xl font-bold gradient-text">Upload Business Data</h1>
        <p className="text-[var(--text-muted)] text-sm">Accepted: CSV, XLSX, XLS. Larger files take longer to analyze.</p>
      </header>

      <Section title="Drop your dataset here" subtitle="Or browse from disk">
        <div
          ref={dropRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          className="border-2 border-dashed border-[var(--border-color)] rounded-2xl p-10 text-center hover:border-brand-500/60 transition-all"
        >
          <UploadCloud className="mx-auto text-[var(--text-muted)] mb-3" size={40} />
          <p className="text-[var(--text-secondary)] mb-4">Drag & drop a CSV / Excel file</p>
          <label className="btn cursor-pointer">
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {busy ? "Uploading..." : "Choose file"}
          </label>
          {err && <p className="text-red-300 mt-4 text-sm">{err}</p>}
        </div>
      </Section>

      {last && (
        <Section title="Upload Summary" subtitle={last.name}>
          <div className="flex items-center gap-2 text-green-300 mb-3">
            <CheckCircle2 size={18} /> Successfully imported {last.rows} rows · {last.columns.length} columns
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold mb-2 text-[var(--text-secondary)]">Columns detected</h4>
              <div className="flex flex-wrap gap-2">
                {last.columns.map((c) => <span key={c} className="badge">{c}</span>)}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-[var(--text-secondary)]">Data preview</h4>
              <div className="overflow-auto max-h-64 scroll-thin">
                <table className="data">
                  <thead><tr>{last.columns.slice(0, 6).map((c) => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>
                    {last.summary?.preview?.slice(0, 6).map((row, i) => (
                      <tr key={i}>
                        {last.columns.slice(0, 6).map((c) => <td key={c}>{row[c]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </Section>
      )}

      <Section title="Datasets" subtitle="Switch the active dataset for analysis">
        <div className="space-y-2">
          {datasets.length === 0 && <p className="text-[var(--text-muted)] text-sm">No datasets yet.</p>}
          {datasets.map((d) => (
            <div key={d.id}
                 className={`flex items-center justify-between p-3 rounded-xl border ${d.active ? "border-brand-500/50 bg-brand-500/5" : "border-[var(--border-color)]"}`}>
              <div className="flex items-center gap-3">
                <FileText className="text-[var(--text-muted)]" size={18} />
                <div>
                  <div className="font-medium">{d.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">{d.rows} rows · {d.columns.length} columns</div>
                </div>
              </div>
              {d.active ? <span className="badge">Active</span>
                        : <button className="btn-ghost btn" onClick={() => api.activate(d.id).then(refresh)}>Activate</button>}
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
