"use client";

import { useState, useCallback } from "react";
import { useAuth } from "./useAuth";

// ═══════════════════════════════════
// TYPES
// ═══════════════════════════════════
export interface Lead {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  source: string;
  status: string;
  priority: string;
  value?: number;
  notes?: string;
  aiScore?: number;
  aiSummary?: string;
  assignedTo?: { id: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
  _count?: { activities: number; emails: number };
}

export interface LeadStats {
  total: number;
  newLeads: number;
  contacted: number;
  qualified: number;
  won: number;
  lost: number;
  totalWonValue: number;
  conversionRate: string;
}

interface Filters {
  status?: string;
  priority?: string;
  source?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ═══════════════════════════════════
// HOOK
// ═══════════════════════════════════
export function useLeads() {
  const { token } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<LeadStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // ── Get Leads ────────────────────
  const getLeads = useCallback(
    async (filters: Filters = {}) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (filters.status) params.append("status", filters.status);
        if (filters.priority) params.append("priority", filters.priority);
        if (filters.source) params.append("source", filters.source);
        if (filters.search) params.append("search", filters.search);
        if (filters.page) params.append("page", String(filters.page));
        if (filters.limit) params.append("limit", String(filters.limit));

        const res = await fetch(`/api/leads?${params}`, { headers });
        const data = await res.json();

        if (data.success) {
          setLeads(data.leads);
          setPagination(data.pagination);
        } else {
          setError(data.error);
        }
      } catch (err) {
        setError("Network error");
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  // ── Get Stats ────────────────────
  const getStats = useCallback(async () => {
    try {
      const res = await fetch("/api/leads?mode=stats", { headers });
      const data = await res.json();
      if (data.success) setStats(data.stats);
    } catch (err) {
      console.error("Stats error:", err);
    }
  }, [token]);

  // ── Create Lead ──────────────────
  const createLead = async (leadData: Partial<Lead>) => {
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers,
        body: JSON.stringify(leadData),
      });
      const data = await res.json();
      if (data.success) {
        await getLeads();
        return { success: true, lead: data.lead };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: "Network error" };
    }
  };

  // ── Update Lead ──────────────────
  const updateLead = async (id: string, leadData: Partial<Lead>) => {
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(leadData),
      });
      const data = await res.json();
      if (data.success) {
        setLeads((prev) =>
          prev.map((l) => (l.id === id ? { ...l, ...data.lead } : l))
        );
        return { success: true, lead: data.lead };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: "Network error" };
    }
  };

  // ── Delete Lead ──────────────────
  const deleteLead = async (id: string) => {
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "DELETE",
        headers,
      });
      const data = await res.json();
      if (data.success) {
        setLeads((prev) => prev.filter((l) => l.id !== id));
        return { success: true };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: "Network error" };
    }
  };

  // ── Score Lead with AI ───────────
  const scoreLead = async (id: string) => {
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "score", leadId: id }),
      });
      const data = await res.json();
      if (data.success) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === id
              ? { ...l, aiScore: data.score, aiSummary: data.summary }
              : l
          )
        );
        return { success: true, score: data.score, summary: data.summary };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: "Network error" };
    }
  };

  return {
    leads,
    stats,
    loading,
    error,
    pagination,
    getLeads,
    getStats,
    createLead,
    updateLead,
    deleteLead,
    scoreLead,
  };
}