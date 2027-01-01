"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  APPLICATION_STATUSES,
  COUNTRIES_OF_INTEREST,
  COUNTRY_CODES,
  INTAKES,
  LEAD_SOURCES,
  type ApplicationStatus,
} from "@/lib/constants";
import type { DuplicateCheckResult, Student, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

interface StudentFormProps {
  mode: "create" | "edit";
  currentUser: UserProfile;
  counselors: Array<{ uid: string; name: string; role: string }>;
  initialStudent?: Student;
}

export function StudentForm({
  mode,
  currentUser,
  counselors,
  initialStudent,
}: StudentFormProps) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [duplicates, setDuplicates] = React.useState<DuplicateCheckResult>({
    phoneMatch: null,
    emailMatch: null,
  });

  const [fullName, setFullName] = React.useState(initialStudent?.fullName ?? "");
  const [phoneCountryCode, setPhoneCountryCode] = React.useState(
    initialStudent?.phoneCountryCode ?? "+91"
  );
  const [phoneNumber, setPhoneNumber] = React.useState(
    initialStudent?.phoneNumber ?? ""
  );
  const [email, setEmail] = React.useState(initialStudent?.email ?? "");
  const [countryOfInterest, setCountryOfInterest] = React.useState(
    initialStudent?.countryOfInterest ?? "United Kingdom"
  );
  const [course, setCourse] = React.useState(initialStudent?.course ?? "");
  const [university, setUniversity] = React.useState(
    initialStudent?.university ?? ""
  );
  const [intake, setIntake] = React.useState(
    initialStudent?.intake ?? INTAKES[0]
  );
  const [leadSource, setLeadSource] = React.useState(
    initialStudent?.leadSource ?? LEAD_SOURCES[0]
  );
  const [assignedCounselorId, setAssignedCounselorId] = React.useState(
    initialStudent
      ? initialStudent.assignedCounselorId || "unassigned"
      : currentUser.uid
  );
  const [status, setStatus] = React.useState<ApplicationStatus>(
    initialStudent?.status ?? "New Enquiry"
  );
  const [applicationDeadline, setApplicationDeadline] = React.useState(
    initialStudent?.applicationDeadline ?? ""
  );
  const [nextFollowUpDate, setNextFollowUpDate] = React.useState(
    initialStudent?.nextFollowUpDate ?? ""
  );
  const [notes, setNotes] = React.useState(initialStudent?.notes ?? "");

  // Debounced duplicate check on phone / email
  React.useEffect(() => {
    const cleanPhone = phoneNumber.replace(/\D/g, "");
    const cleanEmail = email.trim().toLowerCase();
    const timer = setTimeout(async () => {
      if (cleanPhone.length < 6 && !cleanEmail.includes("@")) {
        setDuplicates({ phoneMatch: null, emailMatch: null });
        return;
      }
      try {
        const params = new URLSearchParams({
          countryCode: phoneCountryCode,
          phone: cleanPhone,
          email: cleanEmail,
          excludeId: initialStudent?.id ?? "",
        });
        const res = await fetch(`/api/students/duplicate-check?${params.toString()}`);
        if (res.ok) {
          const json: DuplicateCheckResult = await res.json();
          setDuplicates(json);
        }
      } catch {
        // Ignore silent check errors
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [phoneCountryCode, phoneNumber, email, initialStudent?.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        fullName,
        phoneCountryCode,
        phoneNumber,
        email,
        countryOfInterest,
        course,
        university,
        intake,
        leadSource,
        assignedCounselorId:
          currentUser.role === "admin" ? assignedCounselorId : currentUser.uid,
        status,
        applicationDeadline: applicationDeadline || null,
        nextFollowUpDate: nextFollowUpDate || null,
        notes,
      };

      const url =
        mode === "create"
          ? "/api/students"
          : `/api/students/${initialStudent?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Could not save student.");
        return;
      }

      toast.success(
        mode === "create"
          ? "Student added successfully!"
          : "Student details updated!"
      );
      router.push(`/students/${data.student.id}`);
      router.refresh();
    } catch {
      setError("Network error while saving student.");
    } finally {
      setSaving(false);
    }
  }

  const hasDuplicate = Boolean(duplicates.phoneMatch || duplicates.emailMatch);

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon">
            <Link href={mode === "edit" && initialStudent ? `/students/${initialStudent.id}` : "/students"}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {mode === "create" ? "New Student Admission" : "Edit Student Details"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === "create"
                ? "Enter student contact, study preference, and follow-up date"
                : `Updating profile for ${initialStudent?.fullName}`}
            </p>
          </div>
        </div>
      </div>

      {/* Live Duplicate Warning */}
      {hasDuplicate && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              Possible Duplicate Student Found
            </p>
            {duplicates.phoneMatch && (
              <p className="text-amber-800 dark:text-amber-300">
                Phone <strong>{duplicates.phoneMatch.phoneNormalized}</strong> already
                belongs to <strong>{duplicates.phoneMatch.fullName}</strong> (Counselor:{" "}
                {duplicates.phoneMatch.assignedCounselorName}).{" "}
                {duplicates.phoneMatch.id && (
                  <Link
                    href={`/students/${duplicates.phoneMatch.id}`}
                    className="underline font-medium"
                  >
                    Open existing profile
                  </Link>
                )}
              </p>
            )}
            {duplicates.emailMatch && (
              <p className="text-amber-800 dark:text-amber-300">
                Email <strong>{duplicates.emailMatch.email}</strong> already belongs to{" "}
                <strong>{duplicates.emailMatch.fullName}</strong> (Counselor:{" "}
                {duplicates.emailMatch.assignedCounselorName}).{" "}
                {duplicates.emailMatch.id && (
                  <Link
                    href={`/students/${duplicates.emailMatch.id}`}
                    className="underline font-medium"
                  >
                    Open existing profile
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Section 1: Contact Details */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">1. Student Contact Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="fullName">Full Name *</Label>
            <Input
              id="fullName"
              placeholder="e.g. Mohammed Ayaan Khan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phoneNumber">Phone / WhatsApp Number *</Label>
            <div className="flex gap-2">
              <Select value={phoneCountryCode} onValueChange={setPhoneCountryCode}>
                <SelectTrigger className="w-32 shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRY_CODES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                id="phoneNumber"
                type="tel"
                placeholder="9876543210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="student@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Study Preferences */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">2. Course &amp; Country Preferences</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Country of Interest *</Label>
            <Select value={countryOfInterest} onValueChange={setCountryOfInterest}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES_OF_INTEREST.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Target Intake *</Label>
            <Select value={intake} onValueChange={setIntake}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INTAKES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="course">Course / Program</Label>
            <Input
              id="course"
              placeholder="e.g. MSc Data Science"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="university">University</Label>
            <Input
              id="university"
              placeholder="e.g. University of Birmingham"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Section 3: Pipeline & Follow-up */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">3. Status, Deadlines &amp; Assignment</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Application Status *</Label>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as ApplicationStatus)}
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

          <div className="space-y-1.5">
            <Label>Lead Source *</Label>
            <Select value={leadSource} onValueChange={setLeadSource}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_SOURCES.map((src) => (
                  <SelectItem key={src} value={src}>
                    {src}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nextFollowUpDate">Next Follow-up Date</Label>
            <Input
              id="nextFollowUpDate"
              type="date"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="applicationDeadline">Application Deadline</Label>
            <Input
              id="applicationDeadline"
              type="date"
              value={applicationDeadline}
              onChange={(e) => setApplicationDeadline(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Assigned Counselor</Label>
            {currentUser.role === "admin" ? (
              <Select
                value={assignedCounselorId}
                onValueChange={setAssignedCounselorId}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned (Empty)</SelectItem>
                  {counselors.map((c) => (
                    <SelectItem key={c.uid} value={c.uid}>
                      {c.name} ({c.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={currentUser.name} disabled />
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="notes">File Notes / Remarks</Label>
            <Textarea
              id="notes"
              placeholder="Write IELTS score, budget, documents pending, or special notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button asChild type="button" variant="outline">
          <Link href="/students">Cancel</Link>
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {mode === "create" ? "Save Student" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
