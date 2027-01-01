import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { addDays, format, parseISO, isValid } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { TIMEZONE } from "./constants";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Returns current date in Asia/Kolkata as "YYYY-MM-DD".
 */
export function getTodayIST(): string {
  const nowIST = toZonedTime(new Date(), TIMEZONE);
  return format(nowIST, "yyyy-MM-dd");
}

/**
 * Returns a date string offset by `days` from today in IST as "YYYY-MM-DD".
 */
export function getDateISTOffset(days: number): string {
  const nowIST = toZonedTime(new Date(), TIMEZONE);
  return format(addDays(nowIST, days), "yyyy-MM-dd");
}

/**
 * Converts an ISO timestamp string to "YYYY-MM-DD" in Asia/Kolkata.
 */
export function isoToDateIST(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const zoned = toZonedTime(date, TIMEZONE);
  return format(zoned, "yyyy-MM-dd");
}

/**
 * Formats a "YYYY-MM-DD" or ISO date string strictly as "DD/MM/YYYY" in Asia/Kolkata.
 */
export function formatDateDDMMYYYY(value: string | null | undefined): string {
  if (!value) return "—";
  // Handle plain date strings "YYYY-MM-DD" directly to avoid timezone shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = parseISO(value);
    return isValid(parsed) ? format(parsed, "dd/MM/yyyy") : "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const zoned = toZonedTime(date, TIMEZONE);
  return format(zoned, "dd/MM/yyyy");
}

/**
 * Formats an ISO timestamp string as "DD/MM/YYYY, hh:mm a" in Asia/Kolkata.
 */
export function formatDateTimeIST(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const zoned = toZonedTime(date, TIMEZONE);
  return format(zoned, "dd/MM/yyyy, hh:mm a");
}

/**
 * Strips non-digits from a phone number and combines with country code.
 */
export function normalizePhone(countryCode: string, phoneNumber: string): string {
  const cc = countryCode.startsWith("+")
    ? `+${countryCode.replace(/\D/g, "")}`
    : `+${countryCode.replace(/\D/g, "")}`;
  const digits = phoneNumber.replace(/\D/g, "").replace(/^0+/, "");
  return `${cc}${digits}`;
}

/**
 * Builds a WhatsApp deep link using a normalized phone number.
 */
export function buildWhatsAppUrl(phoneNormalized: string, studentName?: string): string {
  const digits = phoneNormalized.replace(/\D/g, "");
  const message = studentName
    ? encodeURIComponent(
        `Hello ${studentName}, this is from NexGen Education and Migration Consultant. Following up on your study abroad application.`
      )
    : "";
  return message ? `https://wa.me/${digits}?text=${message}` : `https://wa.me/${digits}`;
}

/**
 * Safely escapes a value for CSV output and prevents spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Returns user initials (max 2 characters) for avatars.
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return "NX";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Human-readable relative label for a YYYY-MM-DD date compared to today in IST.
 */
export function getDateBadgeLabel(dateStr: string | null | undefined): {
  label: string;
  tone: "overdue" | "today" | "soon" | "future" | "none";
} {
  if (!dateStr) return { label: "Not set", tone: "none" };
  const today = getTodayIST();
  const tomorrow = getDateISTOffset(1);
  const in7 = getDateISTOffset(7);
  if (dateStr < today) return { label: "Overdue", tone: "overdue" };
  if (dateStr === today) return { label: "Today", tone: "today" };
  if (dateStr === tomorrow) return { label: "Tomorrow", tone: "soon" };
  if (dateStr <= in7) return { label: "This week", tone: "soon" };
  return { label: "Upcoming", tone: "future" };
}
