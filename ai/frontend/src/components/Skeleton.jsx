import React from "react";

function SkeletonPulse({ className = "" }) {
  return (
    <div className={`animate-pulse rounded-xl bg-gradient-to-r from-[var(--input-bg)] via-[var(--border-color)] to-[var(--input-bg)] bg-[length:200%_100%] ${className}`}
      style={{ animation: "shimmer 1.5s ease-in-out infinite" }}
    />
  );
}

export function SkeletonCard({ className = "" }) {
  return (
    <div className={`card space-y-3 ${className}`}>
      <SkeletonPulse className="h-4 w-1/3 rounded-lg" />
      <SkeletonPulse className="h-8 w-1/2 rounded-lg" />
      <SkeletonPulse className="h-3 w-2/3 rounded-lg" />
    </div>
  );
}

export function SkeletonKpi() {
  return (
    <div className="kpi-card space-y-2">
      <SkeletonPulse className="h-3 w-20 rounded" />
      <SkeletonPulse className="h-7 w-28 rounded-lg" />
      <SkeletonPulse className="h-2 w-16 rounded" />
    </div>
  );
}

export function SkeletonChart({ height = 260 }) {
  return (
    <div className="card space-y-3">
      <SkeletonPulse className="h-4 w-1/4 rounded-lg" />
      <SkeletonPulse className="h-3 w-1/3 rounded" />
      <SkeletonPulse className={`w-full rounded-xl`} style={{ height }} />
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }) {
  return (
    <div className="card space-y-3">
      <SkeletonPulse className="h-4 w-1/4 rounded-lg" />
      <div className="space-y-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex gap-3">
            {Array.from({ length: cols }).map((_, j) => (
              <SkeletonPulse key={j} className="h-4 flex-1 rounded" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SkeletonPulse className="h-7 w-48 rounded-lg" />
        <SkeletonPulse className="h-4 w-32 rounded" />
      </div>
      <SkeletonCard />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <SkeletonKpi key={i} />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SkeletonChart height={260} />
        <SkeletonChart height={240} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonChart height={280} />
        <SkeletonChart height={280} />
      </div>
    </div>
  );
}
