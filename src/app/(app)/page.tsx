"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { APPLICATION_STATUSES, STATUS_STYLES } from "@/lib/constants";
import type { DashboardSummary, Student } from "@/lib/types";
import { buildWhatsAppUrl, cn, formatDateDDMMYYYY } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to load dashboard.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error ?? "Failed to load dashboard.");
        return json;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-rose-600 font-medium">{error ?? "Something went wrong."}</p>
        <Button onClick={loadDashboard} variant="outline" className="mt-4">
          Try Again
        </Button>
      </Card>
    );
  }

  const kpis = [
    {
      label: "Total Students",
      value: data.totalStudents,
      icon: Users,
      border: "border-l-blue-500",
      iconColor: "text-blue-600 dark:text-blue-400",
      href: "/students",
    },
    {
      label: "New Today",
      value: data.newToday,
      icon: Sparkles,
      border: "border-l-emerald-500",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      href: "/daily-report",
    },
    {
      label: "Overdue Follow-ups",
      value: data.overdueFollowUps,
      icon: AlertTriangle,
      border: "border-l-rose-500",
      iconColor: "text-rose-600 dark:text-rose-400",
      href: "/reminders?tab=overdue",
    },
    {
      label: "Today's Follow-ups",
      value: data.todayFollowUps,
      icon: CalendarCheck,
      border: "border-l-amber-500",
      iconColor: "text-amber-600 dark:text-amber-400",
      href: "/reminders?tab=today",
    },
    {
      label: "Deadlines (Next 14d)",
      value: data.deadlinesNext14Days,
      icon: CalendarClock,
      border: "border-l-violet-500",
      iconColor: "text-violet-600 dark:text-violet-400",
      href: "/reminders?tab=deadlines",
    },
  ];

  const renderDeadlineList = (list: Student[]) => {
    if (list.length === 0) {
      return (
        <div className="py-10 text-center text-sm text-muted-foreground">
          No deadlines in this window.
        </div>
      );
    }
    return (
      <div className="divide-y divide-border">
        {list.slice(0, 6).map((s) => (
          <Link
            key={s.id}
            href={`/students/${s.id}`}
            className="flex items-center justify-between py-3 hover:bg-muted/50 px-2 rounded-lg transition-colors"
          >
            <div className="min-w-0 pr-2">
              <p className="text-sm font-medium truncate">{s.fullName}</p>
              <p className="text-xs text-muted-foreground truncate">
                {s.countryOfInterest} {s.university ? `· ${s.university}` : ""}
              </p>
            </div>
            <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 shrink-0">
              {formatDateDDMMYYYY(s.applicationDeadline)}
            </span>
          </Link>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome to NexGen CRM · Daily leads, follow-ups &amp; deadlines
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="outline">
            <Link href="/daily-report">
              <ClipboardList className="h-4 w-4 text-emerald-600" />
              Daily Report
            </Link>
          </Button>
          <Button asChild>
            <Link href="/students/new">
              <Plus className="h-4 w-4" />
              New Admission
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards (crisp square-cornered tiles like coursefinder.ai) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href}>
              <Card
                className={cn(
                  "rounded-sm border-0 border-l-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer",
                  kpi.border
                )}
              >
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {kpi.label}
                    </p>
                    <p className="text-2xl font-bold mt-1.5">{kpi.value}</p>
                  </div>
                  <div className={cn("p-2.5 rounded-sm bg-muted/70", kpi.iconColor)}>
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Grid: Status Breakdown + Recent Students (Left) | Upcoming Deadlines (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Application Status Counts (coursefinder.ai-style square tiles) */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Application Status Overview</CardTitle>
              <Link
                href="/students"
                className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                View all students
              </Link>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                {APPLICATION_STATUSES.map((status) => {
                  const style = STATUS_STYLES[status];
                  return (
                    <Link
                      key={status}
                      href={`/students?status=${encodeURIComponent(status)}`}
                      className={cn(
                        "rounded-sm border-l-4 bg-slate-50 dark:bg-slate-900/70 shadow-xs p-4 min-h-[104px] flex flex-col justify-between hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors",
                        style.border
                      )}
                    >
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-snug">
                        {status}
                      </p>
                      <p className="text-2xl font-bold tracking-tight text-foreground">
                        {data.statusCounts[status] ?? 0}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Recent Students */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Recent Student Admissions</CardTitle>
              <Link
                href="/students"
                className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Manage all
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentStudents.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No students added yet. Start by adding your first student.
                  </p>
                  <Button asChild size="sm" className="mt-3">
                    <Link href="/students/new">
                      <Plus className="h-4 w-4" />
                      Add First Student
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {data.recentStudents.map((s) => (
                    <div
                      key={s.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/students/${s.id}`}
                          className="font-medium text-sm hover:text-emerald-600 truncate block"
                        >
                          {s.fullName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {s.countryOfInterest} · {s.intake} · Added{" "}
                          {formatDateDDMMYYYY(s.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={s.status} />
                        <a
                          href={`tel:${s.phoneNormalized}`}
                          className="h-8 w-8 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted"
                          title="Call student"
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={buildWhatsAppUrl(s.phoneNormalized, s.fullName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 w-8 rounded-md bg-[#25D366]/10 text-[#1ebe5d] flex items-center justify-center hover:bg-[#25D366]/20"
                          title="Send WhatsApp"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Upcoming Deadlines Panel (right sidebar like coursefinder.ai) */}
        <Card className="h-fit">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Upcoming Deadlines</CardTitle>
            <Link
              href="/reminders?tab=deadlines"
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="today">
              <TabsList className="w-full grid grid-cols-4 h-9">
                <TabsTrigger value="today" className="text-xs px-1.5">
                  Today ({data.upcomingDeadlines.today.length})
                </TabsTrigger>
                <TabsTrigger value="tomorrow" className="text-xs px-1.5">
                  Tomorrow ({data.upcomingDeadlines.tomorrow.length})
                </TabsTrigger>
                <TabsTrigger value="7d" className="text-xs px-1.5">
                  7 Days ({data.upcomingDeadlines.next7Days.length})
                </TabsTrigger>
                <TabsTrigger value="14d" className="text-xs px-1.5">
                  14 Days ({data.upcomingDeadlines.next14Days.length})
                </TabsTrigger>
              </TabsList>
              <TabsContent value="today">
                {renderDeadlineList(data.upcomingDeadlines.today)}
              </TabsContent>
              <TabsContent value="tomorrow">
                {renderDeadlineList(data.upcomingDeadlines.tomorrow)}
              </TabsContent>
              <TabsContent value="7d">
                {renderDeadlineList(data.upcomingDeadlines.next7Days)}
              </TabsContent>
              <TabsContent value="14d">
                {renderDeadlineList(data.upcomingDeadlines.next14Days)}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
