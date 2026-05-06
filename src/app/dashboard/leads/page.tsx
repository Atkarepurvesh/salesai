// src/app/(dashboard)/leads/page.tsx
//
// Leads Page — SalesAI
// ─────────────────────────────────────────────────────────────────────────────
// Kya karta hai yeh page:
//   1. /api/leads se saare leads fetch karta hai
//   2. HOT / WARM / COLD category badges dikhata hai
//   3. aiScore dikhata hai (AI ne diya hua score)
//   4. Leads ko sort karta hai: HOT → WARM → COLD
//   5. Filter tabs: ALL / HOT / WARM / COLD
//   6. Search by name, email, company
//   7. Loading skeletons, error state, empty state
// ─────────────────────────────────────────────────────────────────────────────

"use client";

import { useEffect, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type LeadStatus = "HOT" | "WARM" | "COLD" | "CONVERTED" | "LOST";

// Category = AI ne assign kiya hua label
// HOT  = score 70+  → turant follow karo
// WARM = score 40+  → 2-3 din mein follow karo
// COLD = score 0-39 → low priority
type Category = "HOT" | "WARM" | "COLD";

interface Lead {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  source?: string;       // IndiaMART | Email | WhatsApp | LinkedIn
  status: LeadStatus;
  score: number;         // purana basic score 0-100
  aiScore?: number;      // 🔥 NEW — AI ka score 0-100
  category?: Category;   // 🔥 NEW — HOT | WARM | COLD
  updatedAt: string;     // ISO date string
}

// ─── Category Sort Order ──────────────────────────────────────────────────────
// HOT = 0 (pehle aaye)
// WARM = 1 (beech mein)
// COLD = 2 (last mein)
// undefined = 3 (sabse last)

const CATEGORY_ORDER: Record<string, number> = {
  HOT:  0,
  WARM: 1,
  COLD: 2,
};

// ─── Category Badge Styles ────────────────────────────────────────────────────
// HOT  → Red
// WARM → Yellow/Amber
// COLD → Gray

const CATEGORY_STYLES: Record<Category, string> = {
  HOT:  "bg-red-500/20 text-red-400 border border-red-500/30",
  WARM: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
  COLD: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30",
};

// Category ke saath emoji bhi dikhao — easy identification
const CATEGORY_EMOJI: Record<Category, string> = {
  HOT:  "🔥",
  WARM: "⚡",
  COLD: "❄️",
};

// ─── Status Badge Styles ──────────────────────────────────────────────────────

const STATUS_STYLES: Record<LeadStatus, string> = {
  HOT:       "bg-red-500/15 text-red-400 border border-red-500/20",
  WARM:      "bg-amber-500/15 text-amber-400 border border-amber-500/20",
  COLD:      "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  CONVERTED: "bg-green-500/15 text-green-400 border border-green-500/20",
  LOST:      "bg-zinc-500/15 text-zinc-400 border border-zinc-500/20",
};

// ─── AI Score Pill Color ──────────────────────────────────────────────────────
// 70+ = green (accha lead)
// 40+ = amber (theek lead)
// 0+  = red   (weak lead)

function aiScorePillClass(score: number): string {
  if (score >= 70) return "bg-green-500/15 text-green-400 border border-green-500/20";
  if (score >= 40) return "bg-amber-500/15 text-amber-400 border border-amber-500/20";
  return "bg-red-500/15 text-red-400 border border-red-500/20";
}

// Purana basic score pill — same logic
function scorePillClass(score: number): string {
  if (score >= 70) return "bg-green-500/15 text-green-400";
  if (score >= 40) return "bg-amber-500/15 text-amber-400";
  return "bg-red-500/15 text-red-400";
}

// ─── Time Ago Helper ──────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60)    return "just now";
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ─── Skeleton Row — Loading State ─────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b border-white/[0.06] animate-pulse">
      <div className="w-8 h-8 rounded-full bg-white/10 flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3 w-36 bg-white/10 rounded" />
        <div className="h-2.5 w-24 bg-white/[0.06] rounded" />
      </div>
      <div className="h-2.5 w-40 bg-white/[0.06] rounded hidden md:block" />
      {/* Category badge skeleton */}
      <div className="h-5 w-14 bg-white/10 rounded-full" />
      {/* Status badge skeleton */}
      <div className="h-5 w-14 bg-white/10 rounded-full" />
      {/* AI Score skeleton */}
      <div className="h-5 w-12 bg-white/10 rounded" />
      <div className="h-2.5 w-12 bg-white/[0.06] rounded hidden lg:block" />
    </div>
  );
}

// ─── Filter Tabs ──────────────────────────────────────────────────────────────
// ALL / HOT / WARM / COLD tabs
// Active tab = dark background
// Count badge dikhata hai har tab pe

type FilterValue = "ALL" | Category;

const FILTER_TABS: FilterValue[] = ["ALL", "HOT", "WARM", "COLD"];

interface FilterTabsProps {
  active: FilterValue;
  onChange: (t: FilterValue) => void;
  counts: Record<string, number>;
}

function FilterTabs({ active, onChange, counts }: FilterTabsProps) {
  return (
    <div className="flex gap-1 bg-white/[0.05] rounded-lg p-1">
      {FILTER_TABS.map((tab) => (
        <button
          key={tab}
          onClick={() => onChange(tab)}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 rounded-md
            text-xs font-medium transition-all duration-150
            ${active === tab
              ? "bg-[#111820] text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-300"}
          `}
        >
          {/* Emoji sirf HOT/WARM/COLD ke liye */}
          {tab !== "ALL" && (
            <span className="text-[10px]">
              {CATEGORY_EMOJI[tab as Category]}
            </span>
          )}
          {tab}
          {/* Count badge */}
          {tab !== "ALL" && counts[tab] > 0 && (
            <span className={`
              text-[9px] font-bold px-1.5 py-0.5 rounded-full
              ${tab === "HOT"  ? "bg-red-500/20 text-red-400"   : ""}
              ${tab === "WARM" ? "bg-amber-500/20 text-amber-400" : ""}
              ${tab === "COLD" ? "bg-zinc-500/20 text-zinc-400"  : ""}
            `}>
              {counts[tab]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-12 h-12 rounded-2xl bg-white/[0.05] flex items-center justify-center mb-4">
        <svg className="w-5 h-5 text-zinc-500" fill="none" stroke="currentColor"
          strokeWidth={1.6} strokeLinecap="round" viewBox="0 0 24 24">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
      <p className="text-sm font-medium text-zinc-300 mb-1">
        {filtered ? "No leads match this filter" : "No leads yet"}
      </p>
      <p className="text-xs text-zinc-600">
        {filtered
          ? "Try switching to 'ALL' to see all leads"
          : "Add your first lead or connect IndiaMART to get started"}
      </p>
    </div>
  );
}

// ─── HOT / WARM / COLD Summary Cards ─────────────────────────────────────────
// Page ke upar teen cards dikhate hain — quick overview

interface SummaryCardsProps {
  counts: Record<string, number>;
  total: number;
}

function SummaryCards({ counts, total }: SummaryCardsProps) {
  const cards = [
    {
      label:    "Hot Leads",
      key:      "HOT",
      emoji:    "🔥",
      bg:       "bg-red-500/10",
      border:   "border-red-500/20",
      text:     "text-red-400",
      subtext:  "Turant follow karo",
    },
    {
      label:    "Warm Leads",
      key:      "WARM",
      emoji:    "⚡",
      bg:       "bg-amber-500/10",
      border:   "border-amber-500/20",
      text:     "text-amber-400",
      subtext:  "2-3 din mein contact karo",
    },
    {
      label:    "Cold Leads",
      key:      "COLD",
      emoji:    "❄️",
      bg:       "bg-zinc-500/10",
      border:   "border-zinc-500/20",
      text:     "text-zinc-400",
      subtext:  "Low priority",
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-3 mb-6">
      {cards.map((card) => (
        <div
          key={card.key}
          className={`
            ${card.bg} border ${card.border}
            rounded-xl px-4 py-3
          `}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-base">{card.emoji}</span>
            <span className={`text-xs font-medium ${card.text}`}>
              {card.label}
            </span>
          </div>
          <p className={`text-2xl font-bold ${card.text}`}>
            {counts[card.key] ?? 0}
          </p>
          <p className="text-[10px] text-zinc-600 mt-0.5">
            {card.subtext}
          </p>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function LeadsPage() {
  const [leads, setLeads]     = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const [search, setSearch]   = useState("");
  const [filter, setFilter]   = useState<FilterValue>("ALL");

  // ── Fetch leads from API ──────────────────────────────────────────────────
  useEffect(() => {
    async function fetchLeads() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/leads");

        if (!res.ok) {
          throw new Error(`Failed to load leads (${res.status})`);
        }

        const json = await res.json();

        // API returns { data: Lead[] }
        const raw: Lead[] = json.data ?? [];

        // ── Sort karo: HOT → WARM → COLD ─────────────────────────────────
        // CATEGORY_ORDER mein HOT=0, WARM=1, COLD=2
        // undefined category wale sabse last
        const sorted = [...raw].sort((a, b) => {
          const aOrder = a.category ? (CATEGORY_ORDER[a.category] ?? 3) : 3;
          const bOrder = b.category ? (CATEGORY_ORDER[b.category] ?? 3) : 3;

          // Same category? aiScore se sort karo (high score pehle)
          if (aOrder === bOrder) {
            return (b.aiScore ?? b.score ?? 0) - (a.aiScore ?? a.score ?? 0);
          }

          return aOrder - bOrder;
        });

        setLeads(sorted);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    }

    fetchLeads();
  }, []);

  // ── Category counts — filter tabs ke liye ────────────────────────────────
  const categoryCounts = leads.reduce<Record<string, number>>((acc, l) => {
    if (l.category) {
      acc[l.category] = (acc[l.category] ?? 0) + 1;
    }
    return acc;
  }, {});

  // ── Status counts — purana system ke liye ────────────────────────────────
  const statusCounts = leads.reduce<Record<string, number>>((acc, l) => {
    acc[l.status] = (acc[l.status] ?? 0) + 1;
    return acc;
  }, {});

  // ── Client-side filter + search ───────────────────────────────────────────
  // Filter tab = category (HOT/WARM/COLD) se filter karo
  const filtered = leads.filter((lead) => {
    // Category filter
    const matchesCategory =
      filter === "ALL" || lead.category === filter;

    // Search — name, email, company mein
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      lead.name.toLowerCase().includes(q) ||
      (lead.email ?? "").toLowerCase().includes(q) ||
      (lead.company ?? "").toLowerCase().includes(q);

    return matchesCategory && matchesSearch;
  });

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-full bg-[#0C1117] text-white p-6">

      {/* ── Page Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Leads
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {loading
              ? "Loading..."
              : `${leads.length} total · 🔥 ${categoryCounts.HOT ?? 0} hot · ⚡ ${categoryCounts.WARM ?? 0} warm · ❄️ ${categoryCounts.COLD ?? 0} cold`}
          </p>
        </div>

        {/* Add Lead Button */}
        <button className="
          inline-flex items-center gap-2 px-4 py-2 rounded-lg
          bg-[#0F8A72] hover:bg-[#0d7a64] text-white text-sm font-medium
          transition-colors duration-150 self-start sm:self-auto
        ">
          <svg className="w-4 h-4" fill="none" stroke="currentColor"
            strokeWidth={2.2} strokeLinecap="round" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add Lead
        </button>
      </div>

      {/* ── Summary Cards: HOT / WARM / COLD count ───────────────────────── */}
      {/* Sirf tab dikhao jab leads load ho jaayein */}
      {!loading && !error && (
        <SummaryCards counts={categoryCounts} total={leads.length} />
      )}

      {/* ── Toolbar: Search + Filter Tabs ────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">

        {/* Search Box */}
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500"
            fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"
            viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search by name, email, company…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="
              w-full pl-9 pr-3 py-2 rounded-lg text-sm
              bg-white/[0.05] border border-white/[0.08]
              text-zinc-200 placeholder:text-zinc-600
              focus:outline-none focus:border-[#0F8A72]/50
              transition-colors
            "
          />
        </div>

        {/* Category Filter Tabs — ALL / HOT / WARM / COLD */}
        <FilterTabs
          active={filter}
          onChange={setFilter}
          counts={categoryCounts}
        />
      </div>

      {/* ── Main Table Card ───────────────────────────────────────────────── */}
      <div className="bg-[#111820] border border-white/[0.06] rounded-xl overflow-hidden">

        {/* Table Header */}
        <div className="
          hidden sm:grid
          grid-cols-[1fr_140px_90px_90px_70px_80px_32px]
          gap-4 px-5 py-3
          border-b border-white/[0.06]
          text-[10px] font-medium text-zinc-600 uppercase tracking-wider
        ">
          <span>Lead</span>
          <span>Email</span>
          <span>Category</span>
          <span>Status</span>
          <span>AI Score</span>
          <span>Last seen</span>
          <span />
        </div>

        {/* Loading Skeletons */}
        {loading && (
          <div>
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="flex items-center gap-3 px-5 py-6 text-sm text-red-400">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor"
              strokeWidth={2} strokeLinecap="round" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {error} —{" "}
            <button
              onClick={() => window.location.reload()}
              className="underline underline-offset-2 hover:text-red-300"
            >
              retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState filtered={filter !== "ALL" || search !== ""} />
        )}

        {/* Lead Rows */}
        {!loading && !error && filtered.map((lead) => (
          <div
            key={lead.id}
            onClick={() => {
              window.location.href = `/dashboard/leads/${lead.id}`;
            }}
            className="
              grid grid-cols-[1fr_auto]
              sm:grid-cols-[1fr_140px_90px_90px_70px_80px_32px]
              gap-4 items-center px-5 py-3.5
              border-b border-white/[0.04] last:border-0
              cursor-pointer hover:bg-white/[0.03]
              transition-colors duration-100 group
            "
          >
            {/* Name + Company + Source */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-zinc-100 truncate group-hover:text-white">
                  {lead.name}
                </p>
              </div>
              <p className="text-xs text-zinc-600 truncate mt-0.5">
                {lead.company
                  ? `${lead.company} · ${lead.source ?? "—"}`
                  : lead.source ?? "—"}
              </p>
            </div>

            {/* Email */}
            <span className="hidden sm:block text-xs text-zinc-500 truncate">
              {lead.email}
            </span>

            {/* 🔥 Category Badge — HOT / WARM / COLD */}
            {/* Yeh AI ne assign kiya hua hai */}
            <span className={`
              inline-flex items-center gap-1 px-2 py-0.5 rounded-full
              text-[10px] font-semibold tracking-wide w-fit
              ${lead.category
                ? CATEGORY_STYLES[lead.category]
                : "bg-zinc-500/10 text-zinc-600 border border-zinc-500/20"}
            `}>
              {lead.category
                ? `${CATEGORY_EMOJI[lead.category]} ${lead.category}`
                : "—"}
            </span>

            {/* Status Badge — NEW / CONTACTED / etc */}
            <span className={`
              inline-flex items-center px-2 py-0.5 rounded-full
              text-[10px] font-semibold tracking-wide w-fit
              ${STATUS_STYLES[lead.status]}
            `}>
              {lead.status}
            </span>

            {/* 🔥 AI Score Pill */}
            {/* aiScore = AI ka score, score = purana basic score */}
            <span className={`
              font-mono text-xs font-bold px-2 py-0.5 rounded w-fit
              ${aiScorePillClass(lead.aiScore ?? lead.score ?? 0)}
            `}>
              {lead.aiScore ?? lead.score ?? "—"}
            </span>

            {/* Last Updated */}
            <span className="hidden sm:block text-xs text-zinc-600">
              {timeAgo(lead.updatedAt)}
            </span>

            {/* 3-dot Menu */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                // TODO: context menu
              }}
              className="
                text-zinc-600 hover:text-zinc-300
                opacity-0 group-hover:opacity-100
                transition-opacity p-1 rounded
                hover:bg-white/[0.06] text-sm leading-none
              "
              aria-label="More options"
            >
              ···
            </button>
          </div>
        ))}
      </div>

      {/* Footer — Result Count */}
      {!loading && !error && filtered.length > 0 && (
        <p className="text-xs text-zinc-600 mt-3 text-center">
          Showing {filtered.length} of {leads.length} leads
          {filter !== "ALL" && ` · Filter: ${filter}`}
        </p>
      )}
    </div>
  );
}