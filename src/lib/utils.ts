import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// ═══════════════════════════════════
// CLASS MERGE
// ═══════════════════════════════════
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ═══════════════════════════════════
// DATE FORMAT
// ═══════════════════════════════════
export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(date: string | Date): string {
  const seconds = Math.floor(
    (new Date().getTime() - new Date(date).getTime()) / 1000
  );

  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

  return formatDate(date);
}

// ═══════════════════════════════════
// NUMBER FORMAT
// ═══════════════════════════════════
export function formatCurrency(amount: number): string {
  if (amount >= 10000000)
    return `₹${(amount / 10000000).toFixed(1)}Cr`;

  if (amount >= 100000)
    return `₹${(amount / 100000).toFixed(1)}L`;

  if (amount >= 1000)
    return `₹${(amount / 1000).toFixed(1)}K`;

  return `₹${amount}`;
}

export function formatNumber(num: number): string {
  if (num >= 1000000)
    return `${(num / 1000000).toFixed(1)}M`;

  if (num >= 1000)
    return `${(num / 1000).toFixed(1)}K`;

  return String(num);
}

// ═══════════════════════════════════
// STATUS COLORS
// ═══════════════════════════════════
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    NEW: "bg-blue-50 text-blue-600 border border-blue-100",
    CONTACTED: "bg-yellow-50 text-yellow-600 border border-yellow-100",
    QUALIFIED: "bg-purple-50 text-purple-600 border border-purple-100",
    PROPOSAL: "bg-orange-50 text-orange-600 border border-orange-100",
    NEGOTIATION: "bg-pink-50 text-pink-600 border border-pink-100",
    WON: "bg-green-50 text-green-600 border border-green-100",
    LOST: "bg-red-50 text-red-600 border border-red-100",
  };

  return colors[status] || "bg-slate-100 text-slate-600";
}

// ═══════════════════════════════════
// PRIORITY COLORS
// ═══════════════════════════════════
export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-600",
    MEDIUM: "bg-blue-50 text-blue-600 border border-blue-100",
    HIGH: "bg-orange-50 text-orange-600 border border-orange-100",
    URGENT: "bg-red-50 text-red-600 border border-red-100",
  };

  return colors[priority] || "bg-slate-100 text-slate-600";
}

// ═══════════════════════════════════
// LEAD SCORE COLORS
// ═══════════════════════════════════
export function getScoreColor(score: number): string {
  if (score >= 80) return "text-green-600";
  if (score >= 60) return "text-yellow-600";
  if (score >= 40) return "text-orange-600";

  return "text-red-600";
}

// ═══════════════════════════════════
// LEAD CATEGORY COLORS
// ═══════════════════════════════════
export function getLeadCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    HOT: "bg-red-50 text-red-600 border border-red-100",
    WARM: "bg-yellow-50 text-yellow-600 border border-yellow-100",
    COLD: "bg-slate-100 text-slate-500 border border-slate-200",
  };

  return colors[category] || "bg-slate-100 text-slate-600";
}