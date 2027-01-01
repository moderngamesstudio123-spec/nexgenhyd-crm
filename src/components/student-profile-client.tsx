"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Edit,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  APPLICATION_STATUSES,
  FOLLOW_UP_TYPES,
  type ApplicationStatus,
  type FollowUpType,
} from "@/lib/constants";
import type { FollowUp, Student, UserProfile } from "@/lib/types";
import {
  buildWhatsAppUrl,
  formatDateDDMMYYYY,
  formatDateTimeIST,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/status-badge";

interface StudentProfileClientProps {
  currentUser: UserProfile;
  initialStudent: Student;
  initialFollowUps: FollowUp[];
}

export function StudentProfileClient({
  currentUser,
  initialStudent,
  initialFollowUps,
}: StudentProfileClientProps) {
  const router = useRouter();
  const [student, setStudent] = React.useState<Student>(initialStudent);
  const [followUps, setFollowUps] = React.useState<FollowUp[]>(initialFollowUps);

  const [addOpen, setAddOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [type, setType] = React.useState<FollowUpType>("call");
  const [nextFollowUpDate, setNextFollowUpDate] = React.useState(
    student.nextFollowUpDate ?? ""
  );
  const [newStatus, setNewStatus] = React.useState<ApplicationStatus>(
    student.status
  );
  const [submitting, setSubmitting] = React.useState(false);

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const [editingFollowUp, setEditingFollowUp] = React.useState<FollowUp | null>(null);
  const [editNote, setEditNote] = React.useState("");
  const [editType, setEditType] = React.useState<FollowUpType>("call");
  const [editNextDate, setEditNextDate] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);

  const [deletingFollowUp, setDeletingFollowUp] = React.useState<FollowUp | null>(null);
  const [removingFollowUp, setRemovingFollowUp] = React.useState(false);

  async function handleAddFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/students/${student.id}/follow-ups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note,
          type,
          nextFollowUpDate: nextFollowUpDate || null,
          status: newStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to save follow-up.");

      setFollowUps((prev) => [json.followUp, ...prev]);
      setStudent(json.student);
      setNote("");
      setAddOpen(false);
      toast.success("Follow-up note added!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save note.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteStudent() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete student.");
      toast.success("Student deleted.");
      router.replace("/students");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
      setDeleting(false);
    }
  }

  function openEditFollowUp(f: FollowUp) {
    setEditingFollowUp(f);
    setEditNote(f.note);
    setEditType(f.type);
    setEditNextDate(f.nextFollowUpDate ?? "");
  }

  async function handleUpdateFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFollowUp || !editNote.trim()) return;
    setSavingEdit(true);
    try {
      const res = await fetch(
        `/api/students/${student.id}/follow-ups/${editingFollowUp.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            note: editNote,
            type: editType,
            nextFollowUpDate: editNextDate || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to update follow-up.");
      setFollowUps((prev) =>
        prev.map((item) =>
          item.id === editingFollowUp.id ? json.followUp : item
        )
      );
      setEditingFollowUp(null);
      toast.success("Follow-up updated!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteFollowUp() {
    if (!deletingFollowUp) return;
    setRemovingFollowUp(true);
    try {
      const res = await fetch(
        `/api/students/${student.id}/follow-ups/${deletingFollowUp.id}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to delete follow-up.");
      setFollowUps((prev) =>
        prev.filter((item) => item.id !== deletingFollowUp.id)
      );
      setDeletingFollowUp(null);
      toast.success("Follow-up deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setRemovingFollowUp(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon">
            <Link href="/students">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight">
                {student.fullName}
              </h1>
              <StatusBadge status={student.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {student.countryOfInterest} · {student.intake} · Added on{" "}
              {formatDateDDMMYYYY(student.createdAt)}
            </p>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={`tel:${student.phoneNormalized}`}>
              <Phone className="h-4 w-4 text-blue-600" />
              Call
            </a>
          </Button>
          <Button asChild variant="whatsapp" size="sm">
            <a
              href={buildWhatsAppUrl(student.phoneNormalized, student.fullName)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Follow-up
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/students/${student.id}/edit`}>
              <Edit className="h-4 w-4" />
              Edit
            </Link>
          </Button>
          {currentUser.role === "admin" && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Student File Details */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Student Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{student.phoneNormalized}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="break-all">{student.email || "—"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>Counselor: {student.assignedCounselorName}</span>
              </div>

              <div className="pt-2 border-t border-border grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Country</p>
                  <p className="font-medium text-sm mt-0.5">{student.countryOfInterest}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Intake</p>
                  <p className="font-medium text-sm mt-0.5">{student.intake}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Course</p>
                  <p className="font-medium text-sm mt-0.5">{student.course || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">University</p>
                  <p className="font-medium text-sm mt-0.5">{student.university || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Lead Source</p>
                  <p className="font-medium text-sm mt-0.5">{student.leadSource}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Created By</p>
                  <p className="font-medium text-sm mt-0.5">{student.createdByName}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-border grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Next Follow-up</p>
                  <p className="font-semibold text-sm mt-0.5 text-amber-600 dark:text-amber-400">
                    {formatDateDDMMYYYY(student.nextFollowUpDate)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">App. Deadline</p>
                  <p className="font-semibold text-sm mt-0.5 text-violet-600 dark:text-violet-400">
                    {formatDateDDMMYYYY(student.applicationDeadline)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-600" />
                File Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap text-foreground/90">
                {student.notes || "No file notes added yet."}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right: Follow-up History Timeline */}
        <Card className="lg:col-span-2 h-fit">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              Follow-up History ({followUps.length})
            </CardTitle>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Follow-up
            </Button>
          </CardHeader>
          <CardContent>
            {followUps.length === 0 ? (
              <div className="py-12 text-center">
                <Calendar className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm font-medium">No follow-ups recorded yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Log every call, WhatsApp message, or meeting to keep track.
                </p>
                <Button size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Add First Follow-up
                </Button>
              </div>
            ) : (
              <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-border">
                {followUps.map((f) => (
                  <div key={f.id} className="relative">
                    <span className="absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-4 ring-card" />
                    <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-foreground capitalize">
                          {f.type} · {f.staffName}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">
                            {formatDateTimeIST(f.date)}
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditFollowUp(f)}
                            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                            title="Edit follow-up"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingFollowUp(f)}
                            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 cursor-pointer"
                            title="Delete follow-up"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm whitespace-pre-wrap">{f.note}</p>
                      {f.nextFollowUpDate && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                          Next follow-up set for:{" "}
                          {formatDateDDMMYYYY(f.nextFollowUpDate)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Follow-up Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Follow-up Note</DialogTitle>
            <DialogDescription>
              Log your conversation with <strong>{student.fullName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddFollowUp} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Contact Type</Label>
                <Select
                  value={type}
                  onValueChange={(v) => setType(v as FollowUpType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FOLLOW_UP_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Update Status</Label>
                <Select
                  value={newStatus}
                  onValueChange={(v) => setNewStatus(v as ApplicationStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLICATION_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="followup-note">Note *</Label>
              <Textarea
                id="followup-note"
                placeholder="Spoke with student, asked for passport & transcripts..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="followup-next">Next Follow-up Date</Label>
              <Input
                id="followup-next"
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Follow-up"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Student Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student Record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{student.fullName}</strong> and
              all follow-up history. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteStudent} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Follow-up Modal */}
      <Dialog
        open={Boolean(editingFollowUp)}
        onOpenChange={(open) => !open && setEditingFollowUp(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Follow-up Note</DialogTitle>
            <DialogDescription>
              Update the follow-up note for <strong>{student.fullName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateFollowUp} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Contact Type</Label>
              <Select
                value={editType}
                onValueChange={(v) => setEditType(v as FollowUpType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FOLLOW_UP_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-followup-note">Note *</Label>
              <Textarea
                id="edit-followup-note"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-followup-next">Next Follow-up Date</Label>
              <Input
                id="edit-followup-next"
                type="date"
                value={editNextDate}
                onChange={(e) => setEditNextDate(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingFollowUp(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Follow-up Confirmation */}
      <AlertDialog
        open={Boolean(deletingFollowUp)}
        onOpenChange={(open) => !open && setDeletingFollowUp(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Follow-up Note?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this follow-up note from{" "}
              <strong>{student.fullName}</strong>&apos;s timeline.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removingFollowUp}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteFollowUp}
              disabled={removingFollowUp}
            >
              {removingFollowUp ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
