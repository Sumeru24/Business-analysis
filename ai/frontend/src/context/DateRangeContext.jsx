import React, { createContext, useContext, useState, useCallback } from "react";

const DateRangeContext = createContext();

export function DateRangeProvider({ children }) {
  const [range, setRange] = useState({ start: null, end: null, label: "All Time" });

  const setPreset = useCallback((preset) => {
    const now = new Date();
    const start = new Date();
    switch (preset) {
      case "7d":
        start.setDate(now.getDate() - 7);
        break;
      case "30d":
        start.setDate(now.getDate() - 30);
        break;
      case "90d":
        start.setDate(now.getDate() - 90);
        break;
      case "6m":
        start.setMonth(now.getMonth() - 6);
        break;
      case "1y":
        start.setFullYear(now.getFullYear() - 1);
        break;
      case "ytd":
        start.setMonth(0); start.setDate(1);
        break;
      default:
        setRange({ start: null, end: null, label: "All Time" });
        return;
    }
    setRange({
      start: start.toISOString().slice(0, 10),
      end: now.toISOString().slice(0, 10),
      label: preset,
    });
  }, []);

  const setCustom = useCallback((start, end) => {
    setRange({ start, end, label: "Custom" });
  }, []);

  return (
    <DateRangeContext.Provider value={{ ...range, setPreset, setCustom }}>
      {children}
    </DateRangeContext.Provider>
  );
}

export function useDateRange() {
  return useContext(DateRangeContext);
}
