import React from "react";
import { Loader2 } from "lucide-react";

export default function Loader({ label = "Loading..." }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 py-12 text-[var(--text-secondary)]">
      <div className="relative">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--border-color)] border-t-brand-500 animate-spin" />
        <div className="absolute inset-0 w-10 h-10 rounded-full border-2 border-transparent border-b-purple-500 animate-spin" style={{ animationDirection: "reverse", animationDuration: "1.5s" }} />
      </div>
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
