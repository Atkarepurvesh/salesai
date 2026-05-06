"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/hooks/useAuth";
import { Bell, Search, ChevronRight, X, Settings, LogOut, User } from "lucide-react";
import { timeAgo } from "@/lib/utils";
import { Dropdown } from "@/components/ui/Dropdown";

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

// Breadcrumb map
const BREADCRUMBS: Record<string, string> = {
  dashboard: "Dashboard",
  leads: "Leads",
  activities: "Activities",
  emails: "Emails",
  settings: "Settings",
  reports: "Reports",
  automation: "Automation",
  calendar: "Calendar",
  whatsapp: "WhatsApp",
};

export default function Navbar({ sidebarCollapsed = false }: { sidebarCollapsed?: boolean }) {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [search, setSearch] = useState("");

  // Breadcrumb segments
  const segments = pathname.split("/").filter(Boolean);

  useEffect(() => {
    if (token) fetchNotifications();
  }, [token]);

  async function fetchNotifications() {
    try {
      const res = await fetch("/api/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch {}
  }

  async function markAllRead() {
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (search.trim()) {
      router.push(`/dashboard/leads?search=${encodeURIComponent(search)}`);
      setSearch("");
    }
  }

  const userMenuItems = [
    {
      label: "Profile",
      icon: <User className="w-3.5 h-3.5" />,
      onClick: () => router.push("/dashboard/settings"),
    },
    {
      label: "Settings",
      icon: <Settings className="w-3.5 h-3.5" />,
      onClick: () => router.push("/dashboard/settings"),
      divider: true,
    },
    {
      label: "Logout",
      icon: <LogOut className="w-3.5 h-3.5" />,
      onClick: logout,
      danger: true,
      divider: true,
    },
  ];

  return (
    <header
      className="fixed top-0 right-0 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-100 flex items-center justify-between px-6 z-40 transition-all duration-300"
      style={{ left: sidebarCollapsed ? "72px" : "260px" }}
    >
      {/* Left — Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-sm">
        {segments.map((seg, i) => (
          <div key={seg} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-300" />}
            <span
              className={
                i === segments.length - 1
                  ? "font-semibold text-slate-800"
                  : "text-slate-400 hover:text-slate-600 cursor-pointer"
              }
            >
              {BREADCRUMBS[seg] || seg}
            </span>
          </div>
        ))}
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Search */}
        <form onSubmit={handleSearch} className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads..."
            className="pl-8 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-indigo-300 focus:bg-white transition-all w-52 focus:w-64"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </form>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative w-8 h-8 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl flex items-center justify-center transition-all"
          >
            <Bell className="w-3.5 h-3.5 text-slate-600" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-1">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {/* Notification Panel */}
          {showNotifications && (
            <div className="absolute right-0 top-11 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <h3 className="text-xs font-semibold text-slate-800">
                  Notifications
                  {unreadCount > 0 && (
                    <span className="ml-1.5 bg-indigo-100 text-indigo-600 text-[10px] px-1.5 py-0.5 rounded-full">
                      {unreadCount} new
                    </span>
                  )}
                </h3>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-[11px] text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center">
                    <Bell className="w-6 h-6 text-slate-200 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">All caught up!</p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 border-b border-slate-50 last:border-0 ${
                        !n.isRead ? "bg-indigo-50/40" : "hover:bg-slate-50"
                      } transition-colors`}
                    >
                      <div className="flex gap-2.5">
                        {!n.isRead && (
                          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 flex-shrink-0" />
                        )}
                        <div className={n.isRead ? "ml-4" : ""}>
                          <p className="text-xs font-medium text-slate-800">{n.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{timeAgo(n.createdAt)}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Dropdown */}
        <Dropdown
          trigger={
            <div className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all cursor-pointer">
              <div className="w-7 h-7 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-[11px]">
                  {user?.name?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="hidden md:block">
                <p className="text-xs font-semibold text-slate-800 leading-none">{user?.name}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{user?.role}</p>
              </div>
            </div>
          }
          items={userMenuItems}
        />
      </div>
    </header>
  );
}