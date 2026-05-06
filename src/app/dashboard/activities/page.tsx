// src/app/(dashboard)/activities/page.tsx
//
// Activities Page — SalesAI
// Shows upcoming activities fetched from /api/activities?mode=upcoming
// An "activity" = any scheduled action: follow-up email, WhatsApp message,
// call reminder, deal review, or system-generated alert.
//
// States handled:
//   1. Loading  → skeleton cards
//   2. Error    → error banner with retry
//   3. Empty    → friendly empty state
//   4. Data     → grouped activity list (Today / Tomorrow / This Week / Later)

"use client";

import { useEffect, useState, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActivityType =
  | "EMAIL"        // send a follow-up email
  | "WHATSAPP"     // send a WhatsApp message
  | "CALL"         // phone call reminder
  | "DEAL_REVIEW"  // review a deal status
  | "ALERT";       // system-generated smart alert

type ActivityStatus = "PENDING" | "DONE" | "SKIPPED" | "OVERDUE";

interface Activity {
  id: string;
  type: ActivityType;
  status: ActivityStatus;
  title: string;           // e.g. "Follow up with Ahmed Al-Farsi"
  description?: string;    // e.g. "No response in 48 hrs — send catalogue"
  leadName?: string;
  leadCompany?: string;
  scheduledAt: string;     // ISO date string
  channel?: string;        // IndiaMART | Email | WhatsApp | LinkedIn
}

// ─── Config maps — one place to update colors / labels ───────────────────────

// Icon SVG paths per activity type
const TYPE_ICON: Record<ActivityType, JSX.Element> = {
  EMAIL: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
      <polyline points="22,6 12,13 2,6"/>
    </svg>
  ),
  WHATSAPP: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7
        8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8
        8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
    </svg>
  ),
  CALL: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07
        19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67
        A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81
        a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27
        a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
    </svg>
  ),
  DEAL_REVIEW: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24">
      <line x1="12" y1="1" x2="12" y2="23"/>
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
    </svg>
  ),
  ALERT: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  ),
};

// Background + text color per activity type (for the icon container)
const TYPE_COLORS: Record<ActivityType, string> = {
  EMAIL:       "bg-blue-500/15 text-blue-400",
  WHATSAPP:    "bg-green-500/15 text-green-400",
  CALL:        "bg-purple-500/15 text-purple-400",
  DEAL_REVIEW: "bg-amber-500/15 text-amber-400",
  ALERT:       "bg-red-500/15 text-red-400",
};

// Status badge styles
const STATUS_STYLES: Record<ActivityStatus, string> = {
  PENDING: "bg-zinc-700/50 text-zinc-400",
  DONE:    "bg-green-500/15 text-green-400",
  SKIPPED: "bg-zinc-700/30 text-zinc-600",
  OVERDUE: "bg-red-500/15 text-red-400",
};

// Human-readable label for each type
const TYPE_LABEL: Record<ActivityType, string> = {
  EMAIL:       "Email",
  WHATSAPP:    "WhatsApp",
  CALL:        "Call",
  DEAL_REVIEW: "Deal Review",
  ALERT:       "Alert",
};

// ─── Date helpers ─────────────────────────────────────────────────────────────

// Format ISO to "9:30 AM" or "Yesterday 2:00 PM" etc.
function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

// Returns a grouping label based on how far the activity is from today
function getGroup(iso: string): "Today" | "Tomorrow" | "This Week" | "Later" | "Overdue" {
  const now   = new Date();
  const date  = new Date(iso);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target= new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0)  return "Overdue";
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays <= 6)  return "This Week";
  return "Later";
}

// "Mon, 12 May" format for group sub-labels
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short",
  });
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="flex gap-3 px-4 py-4 border-b border-white/[0.05] animate-pulse">
      {/* Icon placeholder */}
      <div className="w-8 h-8 rounded-lg bg-white/10 flex-shrink-0 mt-0.5" />
      <div className="flex-1 space-y-2">
        {/* Title */}
        <div className="h-3 w-48 bg-white/10 rounded" />
        {/* Subtitle */}
        <div className="h-2.5 w-32 bg-white/[0.06] rounded" />
        {/* Tags row */}
        <div className="flex gap-2 pt-1">
          <div className="h-4 w-14 bg-white/[0.06] rounded-full" />
          <div className="h-4 w-10 bg-white/[0.06] rounded-full" />
        </div>
      </div>
      {/* Time */}
      <div className="h-3 w-12 bg-white/[0.06] rounded self-start" />
    </div>
  );
}

// ─── Group header ─────────────────────────────────────────────────────────────

function GroupHeader({
  label, count
}: { label: string; count: number }) {
  // Overdue gets a red accent to make urgency obvious
  const isOverdue = label === "Overdue";
  return (
    <div className={`
      flex items-center justify-between
      px-4 py-2.5 border-b border-white/[0.06]
      ${isOverdue ? "bg-red-500/[0.06]" : "bg-white/[0.02]"}
    `}>
      <span className={`
        text-[10px] font-semibold uppercase tracking-widest
        ${isOverdue ? "text-red-400" : "text-zinc-500"}
      `}>
        {label}
      </span>
      <span className={`
        text-[10px] font-medium px-2 py-0.5 rounded-full
        ${isOverdue
          ? "bg-red-500/20 text-red-400"
          : "bg-white/[0.06] text-zinc-500"}
      `}>
        {count}
      </span>
    </div>
  );
}

// ─── Single activity row ──────────────────────────────────────────────────────

interface ActivityRowProps {
  activity: Activity;
  onMarkDone: (id: string) => void;
  onSkip:     (id: string) => void;
}

function ActivityRow({ activity, onMarkDone, onSkip }: ActivityRowProps) {
  // Hover state controls the action buttons visibility
  const [hovered, setHovered] = useState(false);

  const isOverdue = activity.status === "OVERDUE";
  const isDone    = activity.status === "DONE";
  const isSkipped = activity.status === "SKIPPED";

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`
        flex gap-3 px-4 py-4 border-b border-white/[0.04] last:border-0
        transition-colors duration-100 group
        ${isDone || isSkipped
          ? "opacity-50 cursor-default"
          : "hover:bg-white/[0.03] cursor-pointer"}
        ${isOverdue ? "bg-red-500/[0.03]" : ""}
      `}
    >
      {/* Activity type icon */}
      <div className={`
        w-8 h-8 rounded-lg flex items-center justify-center
        flex-shrink-0 mt-0.5
        ${TYPE_COLORS[activity.type]}
      `}>
        {TYPE_ICON[activity.type]}
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0">

        {/* Title */}
        <p className={`
          text-sm font-medium leading-snug
          ${isDone ? "line-through text-zinc-600" : "text-zinc-100"}
        `}>
          {activity.title}
        </p>

        {/* Optional description line */}
        {activity.description && (
          <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
            {activity.description}
          </p>
        )}

        {/* Tag row: type + status + lead company */}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {/* Activity type chip */}
          <span className="text-[10px] text-zinc-600 bg-white/[0.05] px-2 py-0.5 rounded-full">
            {TYPE_LABEL[activity.type]}
          </span>

          {/* Status badge — only show if not PENDING (default) */}
          {activity.status !== "PENDING" && (
            <span className={`
              text-[10px] font-medium px-2 py-0.5 rounded-full
              ${STATUS_STYLES[activity.status]}
            `}>
              {activity.status}
            </span>
          )}

          {/* Lead company if available */}
          {activity.leadCompany && (
            <span className="text-[10px] text-zinc-600">
              · {activity.leadCompany}
            </span>
          )}
        </div>

        {/* Action buttons — appear on hover, hidden for done/skipped */}
        {!isDone && !isSkipped && hovered && (
          <div className="flex gap-2 mt-2.5">
            <button
              onClick={() => onMarkDone(activity.id)}
              className="
                text-[11px] font-medium px-3 py-1 rounded-md
                bg-[#0F8A72]/20 text-[#0F8A72] hover:bg-[#0F8A72]/30
                transition-colors duration-100
              "
            >
              ✓ Mark done
            </button>
            <button
              onClick={() => onSkip(activity.id)}
              className="
                text-[11px] font-medium px-3 py-1 rounded-md
                bg-white/[0.05] text-zinc-500 hover:bg-white/[0.08]
                transition-colors duration-100
              "
            >
              Skip
            </button>
          </div>
        )}
      </div>

      {/* Scheduled time — right-aligned */}
      <div className="flex-shrink-0 text-right">
        <span className={`
          text-xs tabular-nums
          ${isOverdue ? "text-red-400" : "text-zinc-600"}
        `}>
          {formatTime(activity.scheduledAt)}
        </span>
        {/* Show date only if it helps orientation (overdue items) */}
        {isOverdue && (
          <p className="text-[9px] text-red-500/60 mt-0.5">
            {formatDate(activity.scheduledAt)}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="
        w-12 h-12 rounded-2xl bg-white/[0.04]
        flex items-center justify-center mb-4
      ">
        <svg className="w-5 h-5 text-zinc-600" fill="none" stroke="currentColor"
          strokeWidth={1.5} strokeLinecap="round" viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/>
          <line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
      </div>
      <p className="text-sm font-medium text-zinc-400 mb-1">
        No upcoming activities
      </p>
      <p className="text-xs text-zinc-600 max-w-xs">
        When follow-ups are scheduled or leads need attention,
        they'll appear here automatically.
      </p>
    </div>
  );
}

// ─── Summary strip (top of page) ─────────────────────────────────────────────

interface SummaryStripProps {
  activities: Activity[];
}

function SummaryStrip({ activities }: SummaryStripProps) {
  // Count by status for the 3 quick-stat cards
  const overdue = activities.filter(a => a.status === "OVERDUE").length;
  const today   = activities.filter(a => getGroup(a.scheduledAt) === "Today").length;
  const pending = activities.filter(a => a.status === "PENDING").length;

  const stats = [
    { label: "Overdue",  value: overdue, color: "text-red-400",   bg: "bg-red-500/10",   border: "border-red-500/20" },
    { label: "Today",    value: today,   color: "text-amber-400",  bg: "bg-amber-500/10", border: "border-amber-500/20" },
    { label: "Pending",  value: pending, color: "text-zinc-200",   bg: "bg-white/[0.04]", border: "border-white/[0.08]" },
  ];

  return (
    <div className="grid grid-cols-3 gap-3 mb-6">
      {stats.map(s => (
        <div key={s.label} className={`
          ${s.bg} border ${s.border}
          rounded-xl px-4 py-3
        `}>
          <div className={`text-2xl font-semibold tracking-tight ${s.color}`}>
            {s.value}
          </div>
          <div className="text-xs text-zinc-600 mt-0.5">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

// Group order — we render sections in this sequence
const GROUP_ORDER = ["Overdue", "Today", "Tomorrow", "This Week", "Later"] as const;
type Group = typeof GROUP_ORDER[number];

export default function ActivitiesPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<ActivityType | "ALL">("ALL");

  // ── Fetch upcoming activities ──────────────────────────────────────────────
  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // mode=upcoming tells the API to return only future + overdue items
      const res = await fetch("/api/activities?mode=upcoming");

      if (!res.ok) throw new Error(`Error ${res.status}: could not load activities`);

      const json = await res.json();

      // API returns { data: Activity[] }
      setActivities(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on mount
  useEffect(() => { fetchActivities(); }, [fetchActivities]);

  // ── Optimistic "mark done" — update UI instantly, sync in background ───────
  function handleMarkDone(id: string) {
    // Update local state immediately so UI feels instant
    setActivities(prev =>
      prev.map(a => a.id === id ? { ...a, status: "DONE" as ActivityStatus } : a)
    );
    // Fire-and-forget API call
    fetch(`/api/activities/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DONE" }),
    }).catch(() => {
      // If API fails, revert the optimistic update
      setActivities(prev =>
        prev.map(a => a.id === id ? { ...a, status: "PENDING" as ActivityStatus } : a)
      );
    });
  }

  // ── Optimistic "skip" ──────────────────────────────────────────────────────
  function handleSkip(id: string) {
    setActivities(prev =>
      prev.map(a => a.id === id ? { ...a, status: "SKIPPED" as ActivityStatus } : a)
    );
    fetch(`/api/activities/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "SKIPPED" }),
    }).catch(() => {
      setActivities(prev =>
        prev.map(a => a.id === id ? { ...a, status: "PENDING" as ActivityStatus } : a)
      );
    });
  }

  // ── Apply type filter, then group by date ─────────────────────────────────
  const visible = activities.filter(
    a => typeFilter === "ALL" || a.type === typeFilter
  );

  // Build a map: { "Today": [...], "Tomorrow": [...], ... }
  const grouped = visible.reduce<Record<Group, Activity[]>>(
    (acc, a) => {
      const g = getGroup(a.scheduledAt) as Group;
      if (!acc[g]) acc[g] = [];
      acc[g].push(a);
      return acc;
    },
    {} as Record<Group, Activity[]>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-full bg-[#0C1117] text-white p-6">

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Activities
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {loading
              ? "Loading..."
              : `${visible.length} upcoming · ${activities.filter(a => a.status === "OVERDUE").length} overdue`}
          </p>
        </div>

        {/* Refresh button */}
        <button
          onClick={fetchActivities}
          disabled={loading}
          className="
            inline-flex items-center gap-2 px-4 py-2 rounded-lg
            bg-white/[0.05] hover:bg-white/[0.08]
            text-zinc-400 hover:text-zinc-200
            text-sm font-medium transition-colors
            disabled:opacity-40 disabled:cursor-not-allowed
            self-start sm:self-auto
          "
        >
          {/* Refresh icon */}
          <svg className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            fill="none" stroke="currentColor" strokeWidth={2.2}
            strokeLinecap="round" viewBox="0 0 24 24">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          Refresh
        </button>
      </div>

      {/* ── Summary strip — only when data is loaded ──────────────────────── */}
      {!loading && !error && activities.length > 0 && (
        <SummaryStrip activities={activities} />
      )}

      {/* ── Type filter pills ─────────────────────────────────────────────── */}
      {!loading && !error && (
        <div className="flex gap-2 flex-wrap mb-5">
          {(["ALL", "EMAIL", "WHATSAPP", "CALL", "DEAL_REVIEW", "ALERT"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`
                px-3 py-1.5 rounded-lg text-xs font-medium
                transition-all duration-150
                ${typeFilter === t
                  ? "bg-[#0F8A72] text-white"
                  : "bg-white/[0.05] text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.08]"}
              `}
            >
              {t === "ALL" ? "All types" : TYPE_LABEL[t as ActivityType]}
            </button>
          ))}
        </div>
      )}

      {/* ── Main card ─────────────────────────────────────────────────────── */}
      <div className="bg-[#111820] border border-white/[0.06] rounded-xl overflow-hidden">

        {/* Loading skeletons */}
        {loading && (
          <div>
            {Array.from({ length: 7 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-14 gap-3 text-center px-6">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
              <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor"
                strokeWidth={2} strokeLinecap="round" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <p className="text-sm text-red-400 font-medium">{error}</p>
            <button
              onClick={fetchActivities}
              className="
                text-xs text-zinc-400 underline underline-offset-2
                hover:text-zinc-200 transition-colors
              "
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && visible.length === 0 && <EmptyState />}

        {/* ── Grouped activity list ─────────────────────────────────────── */}
        {!loading && !error && GROUP_ORDER.map(group => {
          const items = grouped[group];
          // Skip groups with no items — keeps the list clean
          if (!items || items.length === 0) return null;

          return (
            <div key={group}>
              <GroupHeader label={group} count={items.length} />
              {items.map(activity => (
                <ActivityRow
                  key={activity.id}
                  activity={activity}
                  onMarkDone={handleMarkDone}
                  onSkip={handleSkip}
                />
              ))}
            </div>
          );
        })}
      </div>

      {/* ── Footer hint ───────────────────────────────────────────────────── */}
      {!loading && !error && visible.length > 0 && (
        <p className="text-[11px] text-zinc-700 text-center mt-4">
          Hover over an activity to mark it done or skip it.
          Done activities stay visible but are faded out.
        </p>
      )}
    </div>
  );
}