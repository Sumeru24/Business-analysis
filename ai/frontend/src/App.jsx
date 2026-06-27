import React, { useState } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Menu, Sparkles } from "lucide-react";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { DateRangeProvider } from "./context/DateRangeContext.jsx";
import Sidebar from "./components/Sidebar.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import Login from "./pages/Login.jsx";
import SignUp from "./pages/SignUp.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Analyze from "./pages/Analyze.jsx";
import Forecast from "./pages/Forecast.jsx";
import Chat from "./pages/Chat.jsx";
import Competitors from "./pages/Competitors.jsx";
import Reports from "./pages/Reports.jsx";
import Segments from "./pages/Segments.jsx";
import Insights from "./pages/Insights.jsx";
import Recommendations from "./pages/Recommendations.jsx";
import CLV from "./pages/CLV.jsx";
import Visualizations from "./pages/Visualizations.jsx";
import Models from "./pages/Models.jsx";
import DataSources from "./pages/DataSources.jsx";
import DataExplorer from "./pages/DataExplorer.jsx";
import WhatIf from "./pages/WhatIf.jsx";

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AppLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <DateRangeProvider>
      <div className="flex min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-200">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex-1 flex flex-col min-w-0">
          <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[var(--surface)] border-b border-[var(--border-color)] backdrop-blur-md">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)]"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-gradient-to-br from-brand-500 to-purple-500">
                <Sparkles size={14} className="text-white" />
              </div>
              <span className="font-bold text-sm">AI Analyst</span>
            </div>
            <ThemeToggle />
          </header>

          <main className="flex-1 overflow-y-auto scroll-thin p-4 sm:p-6">
            <ErrorBoundary key={location.pathname} label="This page crashed">
              <Routes>
                <Route path="/"               element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/upload"         element={<ProtectedRoute><DataSources /></ProtectedRoute>} />
                <Route path="/sources"        element={<ProtectedRoute><DataSources /></ProtectedRoute>} />
                <Route path="/analyze"        element={<ProtectedRoute><Analyze /></ProtectedRoute>} />
                <Route path="/segments"       element={<ProtectedRoute><Segments /></ProtectedRoute>} />
                <Route path="/insights"       element={<ProtectedRoute><Insights /></ProtectedRoute>} />
                <Route path="/recommendations" element={<ProtectedRoute><Recommendations /></ProtectedRoute>} />
                <Route path="/clv"            element={<ProtectedRoute><CLV /></ProtectedRoute>} />
                <Route path="/visualizations" element={<ProtectedRoute><Visualizations /></ProtectedRoute>} />
                <Route path="/models"         element={<ProtectedRoute><Models /></ProtectedRoute>} />
                <Route path="/forecast"       element={<ProtectedRoute><Forecast /></ProtectedRoute>} />
                <Route path="/chat"           element={<ProtectedRoute><Chat /></ProtectedRoute>} />
                <Route path="/competitors"    element={<ProtectedRoute><Competitors /></ProtectedRoute>} />
                <Route path="/reports"        element={<ProtectedRoute><Reports /></ProtectedRoute>} />
                <Route path="/explorer"       element={<ProtectedRoute><DataExplorer /></ProtectedRoute>} />
                <Route path="/whatif"         element={<ProtectedRoute><WhatIf /></ProtectedRoute>} />
                <Route path="/login"          element={<Login />} />
                <Route path="/signup"         element={<SignUp />} />
                <Route path="*"              element={<Navigate to="/" replace />} />
              </Routes>
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </DateRangeProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppLayout />
      </AuthProvider>
    </ThemeProvider>
  );
}
