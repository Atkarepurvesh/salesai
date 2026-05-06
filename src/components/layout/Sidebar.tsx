"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/hooks/useAuth";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, Activity, Mail,
  Settings, TrendingUp, LogOut, ChevronRight,
  Zap, MessageSquare, BarChart3, Calendar,
  Workflow, ChevronLeft, Shield,
} from "lucide-react";

const NAV_GROUPS = [
  {
    label: "Main",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Leads", href: "/dashboard/leads", icon: Users },
      { label: "Activities", href: "/dashboard/activities", icon: Activity },
      { label: "Emails", href: "/dashboard/emails", icon: Mail },
      { label: "WhatsApp", href: "/dashboard/whatsapp", icon: MessageSquare },
    ],
  },
  {
    label: "Tools",
    items: [
      { label: "Automation", href: "/dashboard/automation", icon: Workflow },
      { label: "Reports", href: "/dashboard/reports", icon: BarChart3 },
      { label: "Calendar", href: "/dashboard/calendar", icon: Calendar },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  }

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-slate-900 flex flex-col z-50 transition-all duration-300",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      {/* ── Logo ── */}
      <div className={cn(
        "flex items-center h-16 px-5 border-b border-slate-800",
        collapsed ? "justify-center" : "justify-between"
      )}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div>
              <span className="text-white font-bold text-base">SalesAI</span>
              <span className="block text-slate-500 text-[10px] -mt-0.5">AI Powered CRM</span>
            </div>
          )}
        </div>

        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="w-6 h-6 flex items-center justify-center rounded-md text-slate-500 hover:text-white hover:bg-slate-800 transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Expand button (collapsed state) ── */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="mx-auto mt-3 w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-all"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      {/* ── Nav ── */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-600 px-3 mb-2">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 group relative",
                      collapsed ? "justify-center" : "",
                      active
                        ? "bg-indigo-600/90 text-white shadow-lg shadow-indigo-900/30"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    )}
                  >
                    <item.icon className={cn(
                      "w-[18px] h-[18px] flex-shrink-0",
                      active ? "text-white" : "text-slate-500 group-hover:text-white"
                    )} />
                    {!collapsed && (
                      <>
                        <span className="text-sm font-medium">{item.label}</span>
                        {active && (
                          <ChevronRight className="w-3 h-3 ml-auto text-white/50" />
                        )}
                      </>
                    )}

                    {/* Active indicator */}
                    {active && (
                      <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-indigo-400 rounded-l-full" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* AI Status Badge */}
        {!collapsed && (
          <div className="mx-1 p-3.5 bg-gradient-to-br from-indigo-600/10 to-purple-600/10 rounded-xl border border-indigo-500/10">
            <div className="flex items-center gap-2 mb-1">
              <div className="relative">
                <Zap className="w-3.5 h-3.5 text-yellow-400" />
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-green-400 rounded-full" />
              </div>
              <span className="text-white text-xs font-semibold">AI Active</span>
            </div>
            <p className="text-slate-500 text-[11px] leading-relaxed">
              Analyzing leads and suggesting next actions.
            </p>
          </div>
        )}
      </nav>

      {/* ── User Profile ── */}
      <div className="p-3 border-t border-slate-800">
        {collapsed ? (
          <button
            onClick={logout}
            className="w-full flex items-center justify-center p-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-all"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        ) : (
          <div className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-800 transition-all group">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-xs">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-medium truncate">{user?.name}</p>
              <p className="text-slate-500 text-[10px] truncate">{user?.role}</p>
            </div>
            <button
              onClick={logout}
              className="text-slate-600 hover:text-red-400 transition-colors p-1 rounded-lg hover:bg-slate-700"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}