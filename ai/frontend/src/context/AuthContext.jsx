import React, { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext();

const DEFAULT_USERS = [
  { username: "admin", password: "admin123", name: "Admin User", role: "admin" },
  { username: "analyst", password: "analyst123", name: "Data Analyst", role: "analyst" },
  { username: "user", password: "user123", name: "Guest User", role: "viewer" },
];

function getStoredUsers() {
  try {
    const stored = localStorage.getItem("auth_users");
    if (stored) return JSON.parse(stored);
  } catch {}
  return null;
}

function saveStoredUsers(users) {
  localStorage.setItem("auth_users", JSON.stringify(users));
}

function initUsers() {
  const existing = getStoredUsers();
  if (existing && existing.length > 0) return existing;
  saveStoredUsers(DEFAULT_USERS);
  return DEFAULT_USERS;
}

export function AuthProvider({ children }) {
  const [users, setUsers] = useState(initUsers);

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("auth_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    saveStoredUsers(users);
  }, [users]);

  useEffect(() => {
    if (user) {
      localStorage.setItem("auth_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("auth_user");
    }
  }, [user]);

  const login = (username, password) => {
    setLoading(true);
    setError(null);

    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const allUsers = getStoredUsers() || users;
        const found = allUsers.find(
          (u) => u.username === username && u.password === password
        );
        if (found) {
          const { password: _, ...safe } = found;
          setUser(safe);
          setLoading(false);
          resolve(safe);
        } else {
          const msg = "Invalid username or password";
          setError(msg);
          setLoading(false);
          reject(new Error(msg));
        }
      }, 500);
    });
  };

  const signup = ({ username, password, name, role }) => {
    setLoading(true);
    setError(null);

    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const allUsers = getStoredUsers() || users;

        if (allUsers.find((u) => u.username === username)) {
          const msg = "Username already taken";
          setError(msg);
          setLoading(false);
          reject(new Error(msg));
          return;
        }

        const newUser = { username, password, name, role: role || "viewer" };
        const updated = [...allUsers, newUser];
        setUsers(updated);
        saveStoredUsers(updated);

        const { password: _, ...safe } = newUser;
        setUser(safe);
        setLoading(false);
        resolve(safe);
      }, 500);
    });
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("auth_user");
  };

  return (
    <AuthContext.Provider value={{ user, users, loading, error, login, signup, logout, setError }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
