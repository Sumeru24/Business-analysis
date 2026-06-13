import React from "react";

export default function Loader({ label = "Loading..." }) {
  return (
    <div className="card flex items-center justify-center gap-3 py-10 text-[var(--text-secondary)]">
      <div className="w-6 h-6 border-2 border-[var(--border-color)] border-t-brand-500 rounded-full animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
