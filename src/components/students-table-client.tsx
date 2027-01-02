"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  APPLICATION_STATUSES,
  COUNTRIES_OF_INTEREST,
  INTAKES,
} from "@/lib/constants";
import type { Student, UserProfile } from "@/lib/types";
import { buildWhatsAppUrl, formatDateDDMMYYYY, getTodayIST, isoToDateIST } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StatusBadge } from "@/components/status-badge";

interface StudentsTableClientProps {
  currentUser: UserProfile;
  counselors: Array<{ uid: string; name: string }>;
}

export function StudentsTableClient({
  currentUser,
  counselors,
}: StudentsTableClientProps) {
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState(
    searchParams.get("status") ?? "all"
  );
  const [countryFilter, setCountryFilter] = React.useState("all");
  const [intakeFilter, setIntakeFilter] = React.useState("all");
  const [counselorFilter, setCounselorFilter] = React.useState("all");
  const [todayOnly, setTodayOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState("updatedAt");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);

  const [items, setItems] = React.useState<Student[]>([]);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Student | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const buildStudentsQuery = React.useCallback(() => {
    return new URLSearchParams({
      search: searchQuery,
      status: statusFilter,
      country: countryFilter,
      intake: intakeFilter,
      counselorId: counselorFilter,
      todayOnly: String(todayOnly),
      sortBy,
      sortDir,
      page: String(page),
      pageSize: "10",
    }).toString();
  }, [
    searchQuery,
    statusFilter,
    countryFilter,
    intakeFilter,
    counselorFilter,
    todayOnly,
    sortBy,
    sortDir,
    page,
  ]);

  const loadStudents = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/students?${buildStudentsQuery()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to load students.");
      setItems(json.items);
      setTotal(json.total);
      setTotalPages(json.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load students.");
    } finally {
      setLoading(false);
    }
  }, [buildStudentsQuery]);

  // Live debounced search as you type
  React.useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setSearchQuery((prev) => {
        if (prev !== trimmed) setPage(1);
        return trimmed;
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/students?${buildStudentsQuery()}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error ?? "Failed to load students.");
        return json;
      })
      .then((json) => {
        if (active) {
          setItems(json.items);
          setTotal(json.total);
          setTotalPages(json.totalPages);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load students.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildStudentsQuery]);

  async function handleExportCsv() {
    try {
      const res = await fetch("/api/students/export");
      if (!res.ok) throw new Error("Export failed.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nexgen-students.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not export CSV.");
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  function toggleSort(column: string) {
    if (sortBy === column) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(1);
  }

  async function handleReassign(studentId: string, newCounselorId: string) {
    try {
      const res = await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quickUpdate: true,
          assignedCounselorId: newCounselorId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to reassign.");
      toast.success("Counselor updated");
      setItems((prev) =>
        prev.map((s) => (s.id === studentId ? json.student : s))
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reassign failed.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/students/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to delete student.");
      toast.success(`Deleted ${deleteTarget.fullName}`);
      setDeleteTarget(null);
      loadStudents();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Students</h1>
          <p className="text-sm text-muted-foreground">
            Manage student leads, follow-ups, and application statuses ({total} total)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser.role === "admin" && (
            <Button variant="outline" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )}
          <Button asChild>
            <Link href="/students/new">
              <Plus className="h-4 w-4" />
              New Admission
            </Link>
          </Button>
        </div>
      </div>

      {/* Inline Filter Bar (coursefinder.ai-inspired) */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {APPLICATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={countryFilter}
            onValueChange={(v) => {
              setCountryFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Countries" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Countries</SelectItem>
              {COUNTRIES_OF_INTEREST.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={intakeFilter}
            onValueChange={(v) => {
              setIntakeFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Intakes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Intakes</SelectItem>
              {INTAKES.map((i) => (
                <SelectItem key={i} value={i}>
                  {i}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {currentUser.role === "admin" && (
            <Select
              value={counselorFilter}
              onValueChange={(v) => {
                setCounselorFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Counselors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Counselors</SelectItem>
                <SelectItem value="unassigned">Unassigned (Empty)</SelectItem>
                {counselors.map((c) => (
                  <SelectItem key={c.uid} value={c.uid}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by student name, phone, email, or university..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              className="pl-9"
            />
            {searchFocused && searchInput.trim().length >= 2 && items.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-30 rounded-lg border border-border bg-popover shadow-lg divide-y divide-border max-h-64 overflow-y-auto">
                {items.slice(0, 6).map((s) => (
                  <Link
                    key={s.id}
                    href={`/students/${s.id}`}
                    className="flex items-center justify-between px-3 py-2.5 hover:bg-muted transition-colors text-sm"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-medium truncate">{s.fullName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {s.phoneNormalized} · {s.countryOfInterest}
                      </p>
                    </div>
                    <StatusBadge status={s.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
          <Button type="submit">Search</Button>
          <Button
            type="button"
            variant={todayOnly ? "default" : "outline"}
            onClick={() => {
              setTodayOnly((v) => !v);
              setPage(1);
            }}
          >
            Today Only
          </Button>
          {(searchQuery ||
            statusFilter !== "all" ||
            countryFilter !== "all" ||
            intakeFilter !== "all" ||
            counselorFilter !== "all" ||
            todayOnly) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearchInput("");
                setSearchQuery("");
                setStatusFilter("all");
                setCountryFilter("all");
                setIntakeFilter("all");
                setCounselorFilter("all");
                setTodayOnly(false);
                setPage(1);
              }}
            >
              Clear
            </Button>
          )}
        </form>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="p-10 text-center">
            <p className="text-rose-600 font-medium">{error}</p>
            <Button onClick={loadStudents} variant="outline" className="mt-3">
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
            <p className="font-medium">No matching students found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Try changing your filters or add a new student lead.
            </p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/students/new">
                <Plus className="h-4 w-4" />
                New Admission
              </Link>
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("updatedAt")}
                      className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                    >
                      Student Name <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-semibold">Contact</th>
                  <th className="text-left px-4 py-3 font-semibold">Study Plan</th>
                  <th className="text-left px-4 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("status")}
                      className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                    >
                      Status <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("nextFollowUpDate")}
                      className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                    >
                      Follow-up <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("applicationDeadline")}
                      className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                    >
                      Deadline <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-semibold">Assigned To</th>
                  <th className="text-right px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/students/${s.id}`}
                          className="font-semibold text-foreground hover:text-emerald-600"
                        >
                          {s.fullName}
                        </Link>
                        {isoToDateIST(s.updatedAt) === getTodayIST() && (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                            Updated Today
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground block">
                        Added {formatDateDDMMYYYY(s.createdAt)}
                        {isoToDateIST(s.updatedAt) !== isoToDateIST(s.createdAt)
                          ? ` · Updated ${formatDateDDMMYYYY(s.updatedAt)}`
                          : ""}
                      </span>
                    </td>

                    <td className="px-4 py-3 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Phone className="h-3 w-3 text-blue-500 shrink-0" />
                        <span>{s.phoneNormalized}</span>
                      </div>
                      {s.email && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate max-w-[180px]">{s.email}</span>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-medium text-xs">{s.countryOfInterest}</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[180px]">
                        {s.intake} {s.university ? `· ${s.university}` : ""}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>

                    <td className="px-4 py-3 text-xs font-medium">
                      {formatDateDDMMYYYY(s.nextFollowUpDate)}
                    </td>

                    <td className="px-4 py-3 text-xs font-medium">
                      {formatDateDDMMYYYY(s.applicationDeadline)}
                    </td>

                    <td className="px-4 py-3">
                      {currentUser.role === "admin" ? (
                        <Select
                          value={s.assignedCounselorId || "unassigned"}
                          onValueChange={(val) => handleReassign(s.id, val)}
                        >
                          <SelectTrigger className="h-8 w-36 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassigned">Unassigned</SelectItem>
                            {counselors.map((c) => (
                              <SelectItem key={c.uid} value={c.uid}>
                                {c.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs">
                          {s.assignedCounselorName || "Unassigned"}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={buildWhatsAppUrl(s.phoneNormalized, s.fullName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 w-8 rounded-md bg-[#25D366]/10 text-[#1ebe5d] flex items-center justify-center hover:bg-[#25D366]/20"
                          title="Send WhatsApp"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        <Link
                          href={`/students/${s.id}`}
                          className="h-8 w-8 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted"
                          title="Open File & Notes"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {currentUser.role === "admin" && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="h-8 w-8 rounded-md border border-border flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete student"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-xs text-muted-foreground">
            <span>
              Page {page} of {totalPages} ({total} students)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student Record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete{" "}
              <strong>{deleteTarget?.fullName}</strong> and all their follow-up
              history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
