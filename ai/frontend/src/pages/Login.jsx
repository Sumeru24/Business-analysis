import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, Eye, EyeOff, LogIn, AlertCircle, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const { login, loading, error, setError } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Please fill in all fields");
      return;
    }
    try {
      await login(username.trim(), password);
      navigate("/", { replace: true });
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4 transition-colors duration-200">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-500 mb-4 shadow-lg">
            <Sparkles size={32} className="text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold gradient-text">AI Analyst</h1>
          <p className="text-[var(--text-muted)] mt-2 text-sm">Business Intelligence Platform</p>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-1">Sign in</h2>
          <p className="text-[var(--text-muted)] text-sm mb-6">Enter your credentials to continue</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide mb-1.5">
                Username
              </label>
              <input
                className="input"
                type="text"
                placeholder="Enter username"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(null); }}
                autoFocus
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  className="input pr-10"
                  type={showPw ? "text" : "password"}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(null); }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-300 text-sm">
                <AlertCircle size={16} className="shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn w-full justify-center"
              disabled={loading}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <LogIn size={18} /> Sign in
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-6 card text-xs text-[var(--text-muted)] space-y-2">
          <div className="font-semibold text-[var(--text-secondary)]">Demo credentials</div>
          <div className="flex flex-col gap-1">
            {[
              ["admin", "admin123", "Admin"],
              ["analyst", "analyst123", "Analyst"],
              ["user", "user123", "Viewer"],
            ].map(([u, p, role]) => (
              <button
                key={u}
                type="button"
                onClick={() => { setUsername(u); setPassword(p); setError(null); }}
                className="flex justify-between items-center hover:text-[var(--text-primary)] transition text-left"
              >
                <span>
                  <span className="text-[var(--text-secondary)]">{u}</span>
                  <span className="mx-1.5 opacity-40">/</span>
                  <span>{p}</span>
                </span>
                <span className="badge text-[10px]">{role}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="mt-4 text-center text-sm text-[var(--text-muted)]">
          Don&apos;t have an account?{" "}
          <Link to="/signup" className="text-brand-500 dark:text-brand-100 font-medium hover:underline">
            Sign up
          </Link>
        </p>

        <div className="mt-4 flex justify-center">
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
