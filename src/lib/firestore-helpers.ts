import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import type { FollowUp, Student, UserProfile } from "@/lib/types";
import type { ApplicationStatus, FollowUpType } from "@/lib/constants";

function toIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function serializeUser(id: string, data: DocumentData): UserProfile {
  return {
    uid: id,
    name: String(data.name ?? ""),
    email: String(data.email ?? ""),
    role: data.role === "admin" ? "admin" : "counselor",
    active: Boolean(data.active),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function serializeStudent(id: string, data: DocumentData): Student {
  return {
    id,
    fullName: String(data.fullName ?? ""),
    phoneCountryCode: String(data.phoneCountryCode ?? "+91"),
    phoneNumber: String(data.phoneNumber ?? ""),
    phoneNormalized: String(data.phoneNormalized ?? ""),
    email: String(data.email ?? ""),
    emailLower: String(data.emailLower ?? ""),
    countryOfInterest: String(data.countryOfInterest ?? ""),
    course: String(data.course ?? ""),
    university: String(data.university ?? ""),
    intake: String(data.intake ?? ""),
    leadSource: String(data.leadSource ?? ""),
    assignedCounselorId: String(data.assignedCounselorId ?? ""),
    assignedCounselorName: String(data.assignedCounselorName ?? ""),
    status: (data.status ?? "New Enquiry") as ApplicationStatus,
    applicationDeadline: data.applicationDeadline ? String(data.applicationDeadline) : null,
    nextFollowUpDate: data.nextFollowUpDate ? String(data.nextFollowUpDate) : null,
    notes: String(data.notes ?? ""),
    createdById: String(data.createdById ?? ""),
    createdByName: String(data.createdByName ?? ""),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function serializeFollowUp(
  id: string,
  studentId: string,
  data: DocumentData
): FollowUp {
  return {
    id,
    studentId,
    date: toIso(data.date ?? data.createdAt),
    note: String(data.note ?? ""),
    type: (data.type ?? "note") as FollowUpType,
    staffId: String(data.staffId ?? ""),
    staffName: String(data.staffName ?? ""),
    nextFollowUpDate: data.nextFollowUpDate ? String(data.nextFollowUpDate) : null,
    createdAt: toIso(data.createdAt),
  };
}
