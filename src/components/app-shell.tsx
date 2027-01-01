"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bell,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  UserPlus,
  Users,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { getFirebaseClientAuth } from "@/lib/firebase/client";
import { isFirebaseClientConfigured } from "@/lib/env";
import { cn, getInitials } from "@/lib/utils";
import type { ReminderCounts, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";

interface AppShellProps {
  user: UserProfile;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = React.useState(false);
  const [bellOpen, setBellOpen] = React.useState(false);
  const [counts, setCounts] = React.useState<ReminderCounts>({
    overdue: 0,
    today: 0,
    total: 0,
  });
  const [loggingOut, setLoggingOut] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch("/api/reminders")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.counts) {
          setCounts(data.counts);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      if (isFirebaseClientConfigured()) {
        await signOut(getFirebaseClientAuth()).catch(() => {});
      }
      await fetch("/api/auth/session", { method: "DELETE" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/students", label: "Students", icon: Users },
    { href: "/students/new", label: "New Admission", icon: UserPlus },
    { href: "/reminders", label: "Reminders", icon: CalendarClock, badge: counts.total },
    { href: "/daily-report", label: "Daily Report", icon: ClipboardList },
    ...(user.role === "admin"
      ? [{ href: "/staff", label: "Staff", icon: ShieldCheck }]
      : []),
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/students") {
      return pathname === "/students" || (pathname.startsWith("/students/") && pathname !== "/students/new");
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top Emerald Brand Header (inspired by coursefinder.ai) */}
      <header className="sticky top-0 z-40 h-14 bg-emerald-600 text-white shadow-sm flex items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <div className="h-8 w-8 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center border border-white/25">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div className="leading-tight">
              <span className="text-base font-bold block">NexGen CRM</span>
              <span className="text-[10px] text-emerald-100 hidden sm:block">
                Education &amp; Migration Consultant
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            asChild
            size="sm"
            className="hidden sm:inline-flex bg-white text-emerald-700 hover:bg-emerald-50 font-semibold shadow-xs"
          >
            <Link href="/students/new">
              <Plus className="h-4 w-4" />
              New Admission
            </Link>
          </Button>

          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setBellOpen((o) => !o)}
              className="relative h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Follow-up notifications"
            >
              <Bell className="h-4 w-4" />
              {counts.total > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {counts.total > 99 ? "99+" : counts.total}
                </span>
              )}
            </button>

            {bellOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setBellOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-border bg-card text-card-foreground shadow-lg p-4 z-50">
                  <p className="text-sm font-semibold">Follow-up Alerts</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Stay on top of daily student calls
                  </p>
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-sm">
                      <span className="text-rose-700 dark:text-rose-300 font-medium">
                        Overdue follow-ups
                      </span>
                      <span className="font-bold text-rose-700 dark:text-rose-300">
                        {counts.overdue}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-sm">
                      <span className="text-amber-700 dark:text-amber-300 font-medium">
                        Due today
                      </span>
                      <span className="font-bold text-amber-700 dark:text-amber-300">
                        {counts.today}
                      </span>
                    </div>
                  </div>
                  <Button
                    asChild
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => setBellOpen(false)}
                  >
                    <Link href="/reminders">Open Reminders</Link>
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Toggle dark mode"
          >
            <Sun className="h-4 w-4 hidden dark:block" />
            <Moon className="h-4 w-4 block dark:hidden" />
          </button>

          {/* User Pill */}
          <div className="hidden md:flex items-center gap-2 pl-2 border-l border-white/20">
            <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold">
              {getInitials(user.name)}
            </div>
            <div className="leading-tight text-left">
              <p className="text-xs font-semibold">{user.name}</p>
              <p className="text-[10px] text-emerald-100 capitalize">{user.role}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="h-9 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden md:flex flex-col border-r border-border bg-card transition-all duration-200 shrink-0",
            collapsed ? "w-16" : "w-60"
          )}
        >
          <div className="flex items-center justify-end p-2">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="h-7 w-7 rounded-md border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground cursor-pointer"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 px-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    collapsed && "justify-center px-2"
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!collapsed && item.badge && item.badge > 0 ? (
                    <span className="rounded-full bg-rose-500 text-white px-1.5 py-0.5 text-[10px] font-bold">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {!collapsed && (
            <div className="p-3 m-2.5 rounded-xl bg-muted/60 border border-border text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Timezone: IST</p>
              <p className="mt-0.5">All dates shown in DD/MM/YYYY</p>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 pb-20 md:pb-8">
          <div className="max-w-7xl mx-auto p-4 sm:p-6">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-border bg-card/95 backdrop-blur-xs flex items-center justify-around px-2">
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-[11px] font-medium px-2 py-1",
            isActive("/") ? "text-emerald-600" : "text-muted-foreground"
          )}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>Home</span>
        </Link>
        <Link
          href="/students"
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-[11px] font-medium px-2 py-1",
            isActive("/students") ? "text-emerald-600" : "text-muted-foreground"
          )}
        >
          <Users className="h-5 w-5" />
          <span>Students</span>
        </Link>
        <Link
          href="/students/new"
          className="flex flex-col items-center justify-center -mt-4"
        >
          <div className="h-12 w-12 rounded-full bg-emerald-600 text-white shadow-md flex items-center justify-center">
            <Plus className="h-6 w-6" />
          </div>
          <span className="text-[10px] font-medium text-emerald-600 mt-0.5">
            Add
          </span>
        </Link>
        <Link
          href="/reminders"
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium px-2 py-1",
            isActive("/reminders") ? "text-emerald-600" : "text-muted-foreground"
          )}
        >
          <CalendarClock className="h-5 w-5" />
          {counts.total > 0 && (
            <span className="absolute top-0 right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              {counts.total}
            </span>
          )}
          <span>Reminders</span>
        </Link>
        <Link
          href="/daily-report"
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-[11px] font-medium px-2 py-1",
            isActive("/daily-report") ? "text-emerald-600" : "text-muted-foreground"
          )}
        >
          <ClipboardList className="h-5 w-5" />
          <span>Report</span>
        </Link>
      </nav>
    </div>
  );
}
