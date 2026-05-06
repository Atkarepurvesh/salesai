"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/hooks/useAuth";
import { useLeads } from "@/lib/hooks/useLeads";
import { formatCurrency, formatDate, getStatusColor, getPriorityColor, getScoreColor, timeAgo } from "@/lib/utils";
import {
  TrendingUp, Users, Target, DollarSign,
  Activity, ArrowUpRight, ArrowDownRight,
  Zap, Clock, CheckCircle2, AlertCircle,
  BarChart3, RefreshCw,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import Link from "next/link";

// ═══════════════════════════════════
// TYPES
// ═══════════════════════════════════
interface Activity {
  id: string;
  type: string;
  title: string;
  completed: boolean;
  dueDate?: string;
  createdAt: string;
  lead: { id: string; name: string; company?: string };
}

// ═══════════════════════════════════
// STAT CARD
// ═══════════════════════════════════
function StatCard({
  title, value, subtitle, icon: Icon,
  color, trend, trendValue,
}: {
  title: string; value: string | number;
  subtitle?: string; icon: any;
  color: string; trend?: "up" | "down";
  trendValue?: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-100 card-hover">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg ${
            trend === "up"
              ? "bg-green-50 text-green-600"
              : "bg-red-50 text-red-600"
          }`}>
            {trend === "up"
              ? <ArrowUpRight className="w-3 h-3" />
              : <ArrowDownRight className="w-3 h-3" />}
            {trendValue}
          </div>
        )}
      </div>
      <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
      <p className="text-slate-500 text-sm mt-1">{title}</p>
      {subtitle && (
        <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
      )}
    </div>
  );
}

// ═══════════════════════════════════
// MAIN DASHBOARD
// ═══════════════════════════════════
export default function DashboardPage() {
  const { user, token } = useAuth();
  const { stats, leads, getStats, getLeads, loading } = useLeads();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    await Promise.all([
      getStats(),
      getLeads({ limit: 5 }),
      fetchActivities(),
    ]);
  }

  async function fetchActivities() {
    setActivitiesLoading(true);
    try {
      const res = await fetch("/api/activities?mode=upcoming&limit=5", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setActivities(data.activities);
    } catch (err) {
      console.error("Activities error:", err);
    } finally {
      setActivitiesLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // Chart Data
  const pieData = stats
    ? [
        { name: "New", value: stats.newLeads, color: "#6366f1" },
        { name: "Contacted", value: stats.contacted, color: "#f59e0b" },
        { name: "Qualified", value: stats.qualified, color: "#8b5cf6" },
        { name: "Won", value: stats.won, color: "#22c55e" },
        { name: "Lost", value: stats.lost, color: "#ef4444" },
      ].filter((d) => d.value > 0)
    : [];

  const areaData = [
    { month: "Jan", leads: 12, won: 3 },
    { month: "Feb", leads: 19, won: 5 },
    { month: "Mar", leads: 15, won: 4 },
    { month: "Apr", leads: 25, won: 8 },
    { month: "May", leads: 22, won: 7 },
    { month: "Jun", leads: 30, won: 10 },
    { month: "Jul", leads: stats?.total || 28, won: stats?.won || 9 },
  ];

  const activityIcons: Record<string, string> = {
    CALL: "📞",
    EMAIL: "📧",
    MEETING: "🤝",
    FOLLOW_UP: "🔄",
    NOTE: "📝",
    TASK: "✅",
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Good {new Date().getHours() < 12 ? "Morning" : new Date().getHours() < 17 ? "Afternoon" : "Evening"},{" "}
            <span className="gradient-text">{user?.name?.split(" ")[0]}! 👋</span>
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Here's what's happening with your sales today.
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all text-sm font-medium"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* ── Stats Cards ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-2xl p-6 border border-slate-100 h-36 skeleton" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Leads"
            value={stats?.total || 0}
            subtitle={`${stats?.newLeads || 0} new this week`}
            icon={Users}
            color="bg-gradient-to-br from-indigo-500 to-indigo-600"
            trend="up"
            trendValue="12%"
          />
          <StatCard
            title="Won Deals"
            value={stats?.won || 0}
            subtitle={`${stats?.conversionRate || 0}% conversion rate`}
            icon={Target}
            color="bg-gradient-to-br from-green-500 to-emerald-600"
            trend="up"
            trendValue="8%"
          />
          <StatCard
            title="Revenue Won"
            value={formatCurrency(stats?.totalWonValue || 0)}
            subtitle="Total closed value"
            icon={DollarSign}
            color="bg-gradient-to-br from-violet-500 to-purple-600"
            trend="up"
            trendValue="23%"
          />
          <StatCard
            title="In Pipeline"
            value={stats?.qualified || 0}
            subtitle="Qualified leads"
            icon={TrendingUp}
            color="bg-gradient-to-br from-orange-500 to-amber-600"
            trend={stats?.lost && stats.lost > 0 ? "down" : "up"}
            trendValue={`${stats?.lost || 0} lost`}
          />
        </div>
      )}

      {/* ── Charts Row ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Area Chart */}
        <div className="xl:col-span-2 bg-white rounded-2xl p-6 border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-bold text-slate-800">Lead Performance</h2>
              <p className="text-slate-500 text-xs mt-0.5">Leads vs Won deals</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-indigo-500 rounded-full" />
                <span className="text-slate-500">Leads</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-green-500 rounded-full" />
                <span className="text-slate-500">Won</span>
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={areaData}>
              <defs>
                <linearGradient id="leads" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="won" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: "#1e293b",
                  border: "none",
                  borderRadius: "10px",
                  color: "#f1f5f9",
                  fontSize: "12px",
                }}
              />
              <Area type="monotone" dataKey="leads" stroke="#6366f1" strokeWidth={2} fill="url(#leads)" />
              <Area type="monotone" dataKey="won" stroke="#22c55e" strokeWidth={2} fill="url(#won)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie Chart */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100">
          <h2 className="font-bold text-slate-800 mb-1">Lead Status</h2>
          <p className="text-slate-500 text-xs mb-4">Distribution by stage</p>

          {pieData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-300">
              <BarChart3 className="w-10 h-10 mb-2" />
              <p className="text-sm">No data yet</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "#1e293b",
                      border: "none",
                      borderRadius: "8px",
                      color: "#f1f5f9",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="space-y-2 mt-2">
                {pieData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: item.color }} />
                      <span className="text-xs text-slate-600">{item.name}</span>
                    </div>
                    <span className="text-xs font-semibold text-slate-800">{item.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Bottom Row ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent Leads */}
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="flex items-center justify-between p-6 border-b border-slate-50">
            <div>
              <h2 className="font-bold text-slate-800">Recent Leads</h2>
              <p className="text-xs text-slate-500 mt-0.5">Latest additions</p>
            </div>
            <Link
              href="/dashboard/leads"
              className="text-xs text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="divide-y divide-slate-50">
            {loading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="p-4 skeleton h-16" />
              ))
            ) : leads.length === 0 ? (
              <div className="p-8 text-center">
                <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">No leads yet</p>
                <Link
                  href="/dashboard/leads"
                  className="text-indigo-600 text-xs font-medium mt-1 inline-block"
                >
                  Add your first lead →
                </Link>
              </div>
            ) : (
              leads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/dashboard/leads/${lead.id}`}
                  className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-all group"
                >
                  {/* Avatar */}
                  <div className="w-9 h-9 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-indigo-600 font-bold text-sm">
                      {lead.name.charAt(0)}
                    </span>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {lead.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {lead.company || lead.email || "No details"}
                    </p>
                  </div>

                  {/* Right */}
                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(lead.status)}`}>
                      {lead.status}
                    </span>
                    {lead.aiScore && (
                      <span className={`text-xs font-bold ${getScoreColor(lead.aiScore)}`}>
                        AI: {lead.aiScore}
                      </span>
                    )}
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Activities */}
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="flex items-center justify-between p-6 border-b border-slate-50">
            <div>
              <h2 className="font-bold text-slate-800">Upcoming Activities</h2>
              <p className="text-xs text-slate-500 mt-0.5">Tasks & follow-ups</p>
            </div>
            <Link
              href="/dashboard/activities"
              className="text-xs text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="divide-y divide-slate-50">
            {activitiesLoading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="p-4 skeleton h-16" />
              ))
            ) : activities.length === 0 ? (
              <div className="p-8 text-center">
                <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">No upcoming activities</p>
                <Link
                  href="/dashboard/activities"
                  className="text-indigo-600 text-xs font-medium mt-1 inline-block"
                >
                  Schedule one →
                </Link>
              </div>
            ) : (
              activities.map((activity) => (
                <div key={activity.id} className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-all">
                  {/* Icon */}
                  <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center flex-shrink-0 text-base">
                    {activityIcons[activity.type] || "📌"}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {activity.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {activity.lead?.name}
                      {activity.lead?.company && ` • ${activity.lead.company}`}
                    </p>
                  </div>

                  {/* Due */}
                  <div className="flex flex-col items-end gap-1">
                    {activity.dueDate ? (
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-orange-400" />
                        <span className="text-xs text-orange-500 font-medium">
                          {formatDate(activity.dueDate)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">
                        {timeAgo(activity.createdAt)}
                      </span>
                    )}
                    <span className="text-xs text-slate-400">
                      {activity.type}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── AI Insights ── */}
      <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-yellow-300" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-bold mb-1">AI Insights</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
              {[
                {
                  icon: "🎯",
                  text: `${stats?.qualified || 0} leads are ready for proposal`,
                  action: "View Leads",
                  href: "/dashboard/leads?status=QUALIFIED",
                },
                {
                  icon: "⚡",
                  text: `Score your leads with AI for better prioritization`,
                  action: "Score Now",
                  href: "/dashboard/leads",
                },
                {
                  icon: "📧",
                  text: `Generate AI emails for ${stats?.contacted || 0} contacted leads`,
                  action: "Generate",
                  href: "/dashboard/leads?status=CONTACTED",
                },
              ].map((insight) => (
                <div
                  key={insight.text}
                  className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10"
                >
                  <p className="text-white/90 text-xs mb-2">
                    {insight.icon} {insight.text}
                  </p>
                  <Link
                    href={insight.href}
                    className="text-yellow-300 text-xs font-semibold hover:text-yellow-200"
                  >
                    {insight.action} →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}