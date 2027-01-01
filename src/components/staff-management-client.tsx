"use client";

import * as React from "react";
import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import type { UserProfile, UserRole } from "@/lib/types";
import { formatDateDDMMYYYY } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface StaffManagementClientProps {
  currentUserId: string;
  initialStaff: UserProfile[];
}

export function StaffManagementClient({
  currentUserId,
  initialStaff,
}: StaffManagementClientProps) {
  const [staff, setStaff] = React.useState<UserProfile[]>(initialStaff);
  const [addOpen, setAddOpen] = React.useState(false);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [role, setRole] = React.useState<UserRole>("counselor");
  const [saving, setSaving] = React.useState(false);

  const [toggleTarget, setToggleTarget] = React.useState<UserProfile | null>(null);

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to create staff.");
      setStaff((prev) =>
        [...prev, json.staff].sort((a, b) => a.name.localeCompare(b.name))
      );
      toast.success(`Added ${json.staff.name} (${json.staff.role})`);
      setName("");
      setEmail("");
      setPassword("");
      setRole("counselor");
      setAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create staff.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(uid: string, newRole: UserRole) {
    try {
      const res = await fetch(`/api/staff/${uid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to update role.");
      setStaff((prev) => prev.map((s) => (s.uid === uid ? json.staff : s)));
      toast.success("Staff role updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Role update failed.");
    }
  }

  async function handleToggleActive() {
    if (!toggleTarget) return;
    const nextActive = !toggleTarget.active;
    try {
      const res = await fetch(`/api/staff/${toggleTarget.uid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: nextActive }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed to update status.");
      setStaff((prev) =>
        prev.map((s) => (s.uid === toggleTarget.uid ? json.staff : s))
      );
      toast.success(
        nextActive
          ? `${toggleTarget.name} reactivated`
          : `${toggleTarget.name} deactivated`
      );
      setToggleTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff Management</h1>
          <p className="text-sm text-muted-foreground">
            Create counselor &amp; admin accounts, change roles, or deactivate access
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Add Staff Member
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Name</th>
                <th className="text-left px-4 py-3 font-semibold">Email</th>
                <th className="text-left px-4 py-3 font-semibold">Role</th>
                <th className="text-left px-4 py-3 font-semibold">Status</th>
                <th className="text-left px-4 py-3 font-semibold">Created</th>
                <th className="text-right px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {staff.map((member) => {
                const isSelf = member.uid === currentUserId;
                return (
                  <tr key={member.uid} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">
                      {member.name}{" "}
                      {isSelf && (
                        <span className="text-xs text-emerald-600 font-semibold">
                          (You)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{member.email}</td>
                    <td className="px-4 py-3">
                      <Select
                        value={member.role}
                        disabled={isSelf}
                        onValueChange={(v) =>
                          handleRoleChange(member.uid, v as UserRole)
                        }
                      >
                        <SelectTrigger className="h-8 w-32 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="counselor">Counselor</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3">
                      {member.active ? (
                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                          Active
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-rose-600 border-rose-300"
                        >
                          Deactivated
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(member.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isSelf && (
                        <Button
                          variant={member.active ? "outline" : "default"}
                          size="sm"
                          onClick={() => setToggleTarget(member)}
                        >
                          {member.active ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-rose-500" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Activate
                            </>
                          )}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Staff Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Add Staff Account
            </DialogTitle>
            <DialogDescription>
              Only Admins can create staff logins. Share the email &amp; temporary
              password securely with the counselor.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateStaff} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="staff-name">Full Name *</Label>
              <Input
                id="staff-name"
                placeholder="e.g. Ayesha Siddiqui"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-email">Email Address *</Label>
              <Input
                id="staff-email"
                type="email"
                placeholder="ayesha@nexgen.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-password">Temporary Password * (min 8 chars)</Label>
              <div className="relative">
                <Input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-muted-foreground cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Role *</Label>
              <Select
                value={role}
                onValueChange={(v) => setRole(v as UserRole)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="counselor">
                    Counselor (sees only assigned students)
                  </SelectItem>
                  <SelectItem value="admin">
                    Admin (sees all students, staff &amp; CSV export)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Deactivate / Activate Confirmation */}
      <AlertDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && setToggleTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggleTarget?.active ? "Deactivate Staff Member?" : "Reactivate Staff Member?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggleTarget?.active
                ? `${toggleTarget.name} will be signed out immediately and unable to access the CRM.`
                : `${toggleTarget?.name} will be able to sign in again.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleToggleActive}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
