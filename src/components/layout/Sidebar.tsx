// src/components/layout/Sidebar.tsx
// Fixed 260px sidebar with navigation links
// Active route automatically highlighted using usePathname()
// Links: Dashboard, Leads, Activities
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

// ─── Nav items config ─────────────────────────────────────────────────────────
// Yahan se links add/remove karo — baki sab automatic hai
const NAV_ITEMS = [
  {
    href:  "/dashboard",
    label: "Dashboard",
    // Home grid icon
    icon: (
      <svg viewBox="0 0 20 20" fill="currentColor" className="w-[18px] h-[18px]">
        <path d="M2 4.25A2.25 2.25 0 0 1 4.25 2h2.5A2.25 2.25 0 0 1 9 4.25v2.5A2.25 2.25 0 0 1 6.75 9h-2.5A2.25 2.25 0 0 1 2 6.75v-2.5Zm9 0A2.25 2.25 0 0 1 13.25 2h2.5A2.25 2.25 0 0 1 18 4.25v2.5A2.25 2.25 0 0 1 15.75 9h-2.5A2.25 2.25 0 0 1 11 6.75v-2.5Zm-9 9A2.25 2.25 0 0 1 4.25 11h2.5A2.25 2.25 0 0 1 9 13.25v2.5A2.25 2.25 0 0 1 6.75 18h-2.5A2.25 2.25 0 0 1 2 15.75v-2.5Zm9 0A2.25 2.25 0 0 1 13.25 11h2.5A2.25 2.25 0 0 1 18 13.25v2.5A2.25 2.25 0 0 1 15.75 18h-2.5A2.25 2.25 0 0 1 11 15.75v-2.5Z" />
      </svg>
    ),
  },
  {
    href:  "/dashboard/leads",
    label: "Leads",
    // Users icon
    icon: (
      <svg viewBox="0 0 20 20" fill="currentColor" className="w-[18px] h-[18px]">
        <path d="M7 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM14.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM1.615 16.428a1.224 1.224 0 0 1-.569-1.175 6.002 6.002 0 0 1 11.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 0 1 7 18a9.953 9.953 0 0 1-5.385-1.572ZM14.5 16h-.106c.07-.297.088-.611.048-.933a7.47 7.47 0 0 0-1.588-3.755 4.502 4.502 0 0 1 5.874 2.636.818.818 0 0 1-.36.98A7.465 7.465 0 0 1 14.5 16Z" />
      </svg>
    ),
  },
  {
    href:  "/dashboard/activities",
    label: "Activities",
    // Clock / activity icon
    icon: (
      <svg viewBox="0 0 20 20" fill="currentColor" className="w-[18px] h-[18px]">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z"
          clipRule="evenodd"
        />
      </svg>
    ),
  },
]

// ─── Logo mark ────────────────────────────────────────────────────────────────
function LogoMark() {
  return (
    <div className="flex items-center gap-3">
      {/* Bolt icon in indigo square */}
      <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm flex-shrink-0">
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-white">
          <path
            fillRule="evenodd"
            d="M11.983 1.907a.75.75 0 0 0-1.292-.657l-8.5 9.5A.75.75 0 0 0 2.75 12h6.572l-1.305 6.093a.75.75 0 0 0 1.292.657l8.5-9.5A.75.75 0 0 0 17.25 8h-6.572l1.305-6.093Z"
            clipRule="evenodd"
          />
        </svg>
      </div>
      <span className="font-semibold text-[15px] text-slate-900 tracking-tight">
        SalesAI
      </span>
    </div>
  )
}

// ─── Single nav item ──────────────────────────────────────────────────────────
interface NavItemProps {
  href:     string
  label:    string
  icon:     React.ReactNode
  isActive: boolean
}

function NavItem({ href, label, icon, isActive }: NavItemProps) {
  return (
    <Link
      href={href}
      className={[
        // Base styles — all nav items
        "group flex items-center gap-3 px-3 py-2.5 rounded-lg",
        "text-sm font-medium transition-all duration-150 select-none",

        // Active vs inactive styles
        isActive
          // Active: indigo tinted background, indigo text
          ? "bg-indigo-50 text-indigo-700"
          // Inactive: muted text, hover reveals background
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
      ].join(" ")}
      aria-current={isActive ? "page" : undefined}
    >
      {/* Icon — tinted on active, muted on inactive */}
      <span
        className={[
          "flex-shrink-0 transition-colors duration-150",
          isActive
            ? "text-indigo-600"
            : "text-slate-400 group-hover:text-slate-600",
        ].join(" ")}
      >
        {icon}
      </span>

      {/* Label */}
      <span className="flex-1">{label}</span>

      {/* Active indicator dot on the right */}
      {isActive && (
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
      )}
    </Link>
  )
}

// ─── Main Sidebar ─────────────────────────────────────────────────────────────

interface SidebarProps {
  /** User info to show in bottom profile area */
  user?: {
    name:  string
    email: string
  }
  /** Logout handler */
  onLogout?: () => void
}

export default function Sidebar({ user, onLogout }: SidebarProps) {
  // usePathname — current URL path milta hai
  // e.g. "/dashboard/leads" → leads link highlight hoga
  const pathname = usePathname()

  /**
   * isActive check — exact match ya starts-with
   * /dashboard         → exact match only (taaki /dashboard/leads bhi highlight na ho)
   * /dashboard/leads   → starts-with match (nested routes ke liye)
   */
  function checkActive(href: string): boolean {
    if (href === "/dashboard") return pathname === "/dashboard"
    return pathname.startsWith(href)
  }

  return (
    <aside
      // Fixed 260px width, full screen height, left pe stick
      className={[
        "fixed top-0 left-0 h-screen w-[260px]",
        "bg-white border-r border-slate-200",
        "flex flex-col",
        "z-40",                // Overlay ke upar rehna chahiye
      ].join(" ")}
    >

      {/* ── Top: Logo ──────────────────────────────── */}
      <div className="px-5 py-5 border-b border-slate-100">
        <LogoMark />
      </div>

      {/* ── Middle: Navigation links ───────────────── */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">

        {/* Section label — optional, helps when more sections are added */}
        <p className="px-3 mb-2 text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
          Menu
        </p>

        {/* Nav items — loop from NAV_ITEMS config at top of file */}
        <ul className="space-y-0.5" role="list">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <NavItem
                href={item.href}
                label={item.label}
                icon={item.icon}
                isActive={checkActive(item.href)}
              />
            </li>
          ))}
        </ul>
      </nav>

      {/* ── Bottom: User profile + logout ─────────── */}
      {user && (
        <div className="px-3 py-4 border-t border-slate-100">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 transition-colors">

            {/* Avatar — first letter of name */}
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-semibold text-indigo-700">
                {user.name.charAt(0).toUpperCase()}
              </span>
            </div>

            {/* Name + email */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-800 truncate leading-tight">
                {user.name}
              </p>
              <p className="text-xs text-slate-400 truncate leading-tight mt-0.5">
                {user.email}
              </p>
            </div>

            {/* Logout button — arrow-right icon */}
            {onLogout && (
              <button
                onClick={onLogout}
                title="Logout"
                className="flex-shrink-0 text-slate-400 hover:text-red-500 transition-colors p-1 rounded"
              >
                <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
                  <path
                    fillRule="evenodd"
                    d="M2 4.75A2.75 2.75 0 0 1 4.75 2h3a.75.75 0 0 1 0 1.5h-3c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h3a.75.75 0 0 1 0 1.5h-3A2.75 2.75 0 0 1 2 11.25v-6.5ZM9.47 5.22a.75.75 0 0 1 1.06 0l2.5 2.5a.75.75 0 0 1 0 1.06l-2.5 2.5a.75.75 0 1 1-1.06-1.06l1.22-1.22H6.75a.75.75 0 0 1 0-1.5h3.94L9.47 6.28a.75.75 0 0 1 0-1.06Z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
  )
}

// ─── Layout helper ────────────────────────────────────────────────────────────
// Dashboard layout mein sidebar ke saath use karo:
//
// <div className="flex">
//   <Sidebar user={user} onLogout={logoutAction} />
//   <main className="ml-[260px] flex-1 min-h-screen">
//     {children}
//   </main>
// </div>