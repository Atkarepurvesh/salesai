"use client";


import React, { useState, useEffect, createContext, useContext } from "react";


// ═══════════════════════════════════
// TYPES
// ═══════════════════════════════════
interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  _count?: {
    leads: number;
    activities: number;
    notifications: number;
  };
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signup: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// ═══════════════════════════════════
// CONTEXT
// ═══════════════════════════════════
export const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  loading: true,
  login: async () => ({ success: false }),
  signup: async () => ({ success: false }),
  logout: async () => {},
  refreshUser: async () => {},
});

// ═══════════════════════════════════
// PROVIDER
// ═══════════════════════════════════
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // App start pe user check karo
  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const savedToken = localStorage.getItem("token");
      if (!savedToken) {
        setLoading(false);
        return;
      }

      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${savedToken}` },
      });

      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setToken(savedToken);
      } else {
        localStorage.removeItem("token");
      }
    } catch (error) {
      console.error("Auth check error:", error);
      localStorage.removeItem("token");
    } finally {
      setLoading(false);
    }
  }

  // ── Login ────────────────────────
  async function login(
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (data.success) {
        setUser(data.user);
        setToken(data.token);
        localStorage.setItem("token", data.token);
        return { success: true };
      }

      return { success: false, error: data.error };
    } catch (error) {
      return { success: false, error: "Network error — internet check karo" };
    }
  }

  // ── Signup ───────────────────────
  async function signup(
    name: string,
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();

      if (data.success) {
        setUser(data.user);
        setToken(data.token);
        localStorage.setItem("token", data.token);
        return { success: true };
      }

      return { success: false, error: data.error };
    } catch (error) {
      return { success: false, error: "Network error — internet check karo" };
    }
  }

  // ── Logout ───────────────────────
  async function logout(): Promise<void> {
    try {
      await fetch("/api/auth/me", { method: "DELETE" });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setUser(null);
      setToken(null);
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
  }

  // ── Refresh User ─────────────────
  async function refreshUser(): Promise<void> {
    await checkAuth();
  }

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, signup, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ═══════════════════════════════════
// HOOK
// ═══════════════════════════════════
export function useAuth() {
  return useContext(AuthContext);
}