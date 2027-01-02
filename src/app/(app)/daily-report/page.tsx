"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  ClipboardList,
  Copy,
  MessageCircle,
  Plus,
  Sparkles,
  Users,
  AlertTriangle,
  CalendarCheck,
} from "lucide-react";
import { toast } from "sonner";
import type { Student } from "@/lib/types";
import { formatDateTimeIST, getTodayIST } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";

interface DailyFollowUp {
  id: string;
  studentId: string;
  studentName: string;
  studentCountry: string;
  studentStatus: string;
  date: string;
  note: string;
  type: string;
  staffName: string;
}

interface DailyReportResponse {
  date: string;
  formattedDate: string;
  totalStudents: number;
  newLeads: Student[];
  updatedToday: Student[];
  followUpsDone: DailyFollowUp[];
  overdueCount: number;
  dueOnDateCount: number;
  whatsappText: string;
}

export default function DailyReportPage() {
  const [selectedDate, setSelectedDate] = React.useState(getTodayIST());
  const [report, setReport] = React.useState<DailyReportResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/daily-report?date=${encodeURIComponent(selectedDate)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error ?? "Failed to load report.");
        return json;
      })
      .then((json) => {
        if (active) setReport(json);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load report.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDate]);

  function handleSendWhatsApp() {
    if (!report) return;
    const url = `https://wa.me/?text=${encodeURIComponent(report.whatsappText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleCopy() {
    if (!report) return;
    await navigator.clipboard.writeText(report.whatsappText);
    setCopied(true);
    toast.success("Daily report copied!");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daily Work Report</h1>
          <p className="text-sm text-muted-foreground">
            Track daily leads, follow-ups completed, and share in 1 click on WhatsApp
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-40"
          />
          <Button variant="outline" onClick={handleCopy} disabled={!report}>
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            Copy Report
          </Button>
          <Button variant="whatsapp" onClick={handleSendWhatsApp} disabled={!report}>
            <MessageCircle className="h-4 w-4" />
            Send on WhatsApp
          </Button>
          <Button asChild>
            <Link href="/students/new">
              <Plus className="h-4 w-4" />
              New Admission
            </Link>
          </Button>
        </div>
      </div>

      {loading || !report ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card className="rounded-sm border-0 border-l-4 border-l-emerald-500 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">New Leads ({report.formattedDate})</p>
                  <p className="text-2xl font-bold mt-1.5">{report.newLeads.length}</p>
                </div>
                <Sparkles className="h-5 w-5 text-emerald-600" />
              </CardContent>
            </Card>

            <Card className="rounded-sm border-0 border-l-4 border-l-teal-500 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Files Updated</p>
                  <p className="text-2xl font-bold mt-1.5">{report.updatedToday?.length ?? 0}</p>
                </div>
                <Users className="h-5 w-5 text-teal-600" />
              </CardContent>
            </Card>

            <Card className="rounded-sm border-0 border-l-4 border-l-blue-500 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Follow-ups Completed</p>
                  <p className="text-2xl font-bold mt-1.5">{report.followUpsDone.length}</p>
                </div>
                <ClipboardList className="h-5 w-5 text-blue-600" />
              </CardContent>
            </Card>

            <Card className="rounded-sm border-0 border-l-4 border-l-amber-500 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Pending Follow-ups</p>
                  <p className="text-2xl font-bold mt-1.5">{report.dueOnDateCount}</p>
                </div>
                <CalendarCheck className="h-5 w-5 text-amber-600" />
              </CardContent>
            </Card>

            <Card className="rounded-sm border-0 border-l-4 border-l-rose-500 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Overdue Follow-ups</p>
                  <p className="text-2xl font-bold mt-1.5">{report.overdueCount}</p>
                </div>
                <AlertTriangle className="h-5 w-5 text-rose-600" />
              </CardContent>
            </Card>
          </div>

          {/* Files Updated Today */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-600" />
                Files Updated on {report.formattedDate} ({report.updatedToday?.length ?? 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!report.updatedToday || report.updatedToday.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No existing student files were updated on {report.formattedDate}.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {report.updatedToday.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/students/${s.id}`}
                          className="text-sm font-medium hover:text-emerald-600 truncate block"
                        >
                          {s.fullName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {s.countryOfInterest} · {s.assignedCounselorName || "Unassigned"} · Updated{" "}
                          {formatDateTimeIST(s.updatedAt)}
                        </p>
                      </div>
                      <StatusBadge status={s.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* New Leads List */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-emerald-600" />
                  New Leads Added ({report.newLeads.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {report.newLeads.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    No new students added on {report.formattedDate}.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {report.newLeads.map((s) => (
                      <div key={s.id} className="py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/students/${s.id}`}
                            className="text-sm font-medium hover:text-emerald-600 truncate block"
                          >
                            {s.fullName}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {s.countryOfInterest} · {s.leadSource} · {s.phoneNormalized}
                          </p>
                        </div>
                        <StatusBadge status={s.status} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Follow-ups Completed */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-blue-600" />
                  Follow-ups Logged ({report.followUpsDone.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {report.followUpsDone.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    No follow-up notes logged on {report.formattedDate}.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {report.followUpsDone.map((f) => (
                      <div key={f.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/students/${f.studentId}`}
                            className="text-sm font-medium hover:text-emerald-600"
                          >
                            {f.studentName}
                          </Link>
                          <span className="text-[11px] text-muted-foreground">
                            {formatDateTimeIST(f.date)}
                          </span>
                        </div>
                        <p className="text-sm text-foreground/90">{f.note}</p>
                        <p className="text-xs text-muted-foreground">
                          By {f.staffName} · {f.studentCountry}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
