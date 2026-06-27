import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Upload, Bot, LineChart, FileBarChart,
  Target, Sparkles, Database, Users, Lightbulb, Wand2, Gem,
  Network, Brain, X, LogOut, User, Link2, Search, Sliders,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const links = [
  { to: "/sources",         label: "Data Sources",     icon: Link2 },
  { to: "/",               label: "Dashboard",        icon: LayoutDashboard },
  { to: "/explorer",       label: "Data Explorer",    icon: Search },
  { to: "/whatif",         label: "What-If Simulator", icon: Sliders },
  { to: "/analyze",        label: "Analyze",          icon: Database },
  { to: "/segments",       label: "Segments",         icon: Users },
  { to: "/insights",       label: "Insights",         icon: Lightbulb },
  { to: "/recommendations",label: "Recommendations",  icon: Wand2 },
  { to: "/clv",            label: "CLV",              icon: Gem },
  { to: "/visualizations", label: "Visualizations",   icon: Network },
  { to: "/models",         label: "Models",           icon: Brain },
  { to: "/forecast",       label: "Forecast",         icon: LineChart },
  { to: "/chat",           label: "AI Chat",          icon: Bot },
  { to: "/competitors",    label: "Market",           icon: Target },
  { to: "/reports",        label: "Reports",          icon: FileBarChart },
];

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
    onClose();
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-64
          bg-[var(--surface)] border-r border-[var(--border-color)]
          p-4 flex flex-col
          transition-transform duration-300 ease-in-out
          lg:translate-x-0 lg:static lg:z-auto
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between px-2 py-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-brand-500 to-purple-500">
              <Sparkles size={18} className="text-white" />
            </div>
            <div>
              <div className="font-bold text-[var(--text-primary)] leading-tight">AI Analyst</div>
              <div className="text-[11px] text-[var(--text-muted)]">Business Intelligence</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--nav-hover)] text-[var(--text-secondary)]"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex flex-col gap-1 mt-4 overflow-y-auto scroll-thin pr-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-3">
          <ThemeToggle className="w-full justify-center" />
        </div>

        <div className="mt-3 card text-xs text-[var(--text-muted)]">
          <div className="font-semibold text-[var(--text-primary)] mb-1">Quick Tips</div>
          Use <span className="text-[var(--text-secondary)]">Data Explorer</span> to ask questions in English, or try the <span className="text-[var(--text-secondary)]">What-If Simulator</span> to model scenarios.
        </div>

        {user && (
          <div className="mt-3 pt-3 border-t border-[var(--border-color)]">
            <div className="flex items-center gap-2 px-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500/20 to-purple-500/20 border border-[var(--border-color)] flex items-center justify-center">
                <User size={14} className="text-[var(--text-secondary)]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-[var(--text-primary)] truncate">{user.name}</div>
                <div className="text-[11px] text-[var(--text-muted)] capitalize">{user.role}</div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="nav-link w-full text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
            >
              <LogOut size={18} />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
