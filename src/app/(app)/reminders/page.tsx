"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  Phone,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import type { Student } from "@/lib/types";
import {
  buildWhatsAppUrl,
  formatDateDDMMYYYY,
  getDateISTOffset,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";

interface RemindersData {
  overdue: Student[];
  today: Student[];
  next7Days: Student[];
  upcomingDeadlines: Student[];
}

export default function RemindersPage() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") ?? "overdue";

  const [data, setData] = React.useState<RemindersData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [rescheduleStudent, setRescheduleStudent] = React.useState<Student | null>(null);
  const [newDate, setNewDate] = React.useState(getDateISTOffset(1));
  const [saving, setSaving] = React.useState(false);

  const loadReminders = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reminders");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to load reminders.");
      setData(json);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load reminders.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/reminders")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error ?? "Failed to load reminders.");
        return json;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load reminders.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleMarkDone(student: Student) {
    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quickUpdate: true,
          nextFollowUpDate: null,
          logNote: "Follow-up marked as done from Reminders.",
        }),
      });
      if (!res.ok) throw new Error("Could not mark follow-up done.");
      toast.success(`Marked follow-up done for ${student.fullName}`);
      loadReminders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleStudent || !newDate) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${rescheduleStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quickUpdate: true,
          nextFollowUpDate: newDate,
          logNote: `Follow-up rescheduled to ${formatDateDDMMYYYY(newDate)}.`,
        }),
      });
      if (!res.ok) throw new Error("Could not reschedule.");
      toast.success(`Rescheduled ${rescheduleStudent.fullName} to ${formatDateDDMMYYYY(newDate)}`);
      setRescheduleStudent(null);
      loadReminders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reschedule failed.");
    } finally {
      setSaving(false);
    }
  }

  function renderList(items: Student[], dateMode: "followup" | "deadline") {
    if (items.length === 0) {
      return (
        <Card className="p-10 text-center">
          <CalendarClock className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm font-medium">You&apos;re all caught up!</p>
          <p className="text-xs text-muted-foreground mt-1">
            No items in this category right now.
          </p>
        </Card>
      );
    }

    return (
      <div className="space-y-3">
        {items.map((s) => (
          <Card key={s.id} className="hover:shadow-sm transition-shadow">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/students/${s.id}`}
                    className="font-semibold text-base hover:text-emerald-600"
                  >
                    {s.fullName}
                  </Link>
                  <StatusBadge status={s.status} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {s.countryOfInterest} {s.university ? `· ${s.university}` : ""} ·{" "}
                  Counselor: {s.assignedCounselorName}
                </p>
                <p className="text-xs font-medium text-foreground">
                  {dateMode === "deadline" ? (
                    <>Application Deadline: {formatDateDDMMYYYY(s.applicationDeadline)}</>
                  ) : (
                    <>Follow-up Date: {formatDateDDMMYYYY(s.nextFollowUpDate)}</>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button asChild variant="outline" size="sm">
                  <a href={`tel:${s.phoneNormalized}`}>
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </a>
                </Button>
                <Button asChild variant="whatsapp" size="sm">
                  <a
                    href={buildWhatsAppUrl(s.phoneNormalized, s.fullName)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </Button>
                {dateMode === "followup" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRescheduleStudent(s);
                        setNewDate(getDateISTOffset(1));
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reschedule
                    </Button>
                    <Button size="sm" onClick={() => handleMarkDone(s)}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Done
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reminders &amp; Deadlines</h1>
        <p className="text-sm text-muted-foreground">
          Never miss a student follow-up or university application deadline
        </p>
      </div>

      {loading || !data ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue={initialTab}>
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="overdue">
              Overdue ({data.overdue.length})
            </TabsTrigger>
            <TabsTrigger value="today">
              Today ({data.today.length})
            </TabsTrigger>
            <TabsTrigger value="next7">
              Next 7 Days ({data.next7Days.length})
            </TabsTrigger>
            <TabsTrigger value="deadlines">
              Upcoming Deadlines ({data.upcomingDeadlines.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overdue">
            {renderList(data.overdue, "followup")}
          </TabsContent>
          <TabsContent value="today">
            {renderList(data.today, "followup")}
          </TabsContent>
          <TabsContent value="next7">
            {renderList(data.next7Days, "followup")}
          </TabsContent>
          <TabsContent value="deadlines">
            {renderList(data.upcomingDeadlines, "deadline")}
          </TabsContent>
        </Tabs>
      )}

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleStudent)}
        onOpenChange={(open) => !open && setRescheduleStudent(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule Follow-up</DialogTitle>
            <DialogDescription>
              Pick a new follow-up date for{" "}
              <strong>{rescheduleStudent?.fullName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReschedule} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reschedule-date">Next Follow-up Date</Label>
              <Input
                id="reschedule-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRescheduleStudent(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save New Date"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
