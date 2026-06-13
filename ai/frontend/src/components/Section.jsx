import React from "react";

export default function Section({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      <div className="flex items-start justify-between mb-3 gap-2">
        <div className="min-w-0">
          <h3 className="text-[var(--text-primary)] font-semibold">{title}</h3>
          {subtitle && <p className="text-[var(--text-muted)] text-xs mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
