export const APPLICATION_STATUSES = [
  "New Enquiry",
  "Call Not Received",
  "Counselling Done",
  "Documents Pending",
  "Application Submitted",
  "Offer Received",
  "Fee Paid",
  "Visa Filed",
  "Visa Approved",
  "Visa Rejected",
  "Not Interested",
  "GRANT",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_STYLES: Record<
  ApplicationStatus,
  {
    badge: string;
    border: string;
    dot: string;
    text: string;
  }
> = {
  "New Enquiry": {
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    border: "border-l-sky-500",
    dot: "bg-sky-500",
    text: "text-sky-600 dark:text-sky-400",
  },
  "Call Not Received": {
    badge:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
    border: "border-l-orange-500",
    dot: "bg-orange-500",
    text: "text-orange-600 dark:text-orange-400",
  },
  "Counselling Done": {
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
    border: "border-l-indigo-500",
    dot: "bg-indigo-500",
    text: "text-indigo-600 dark:text-indigo-400",
  },
  "Documents Pending": {
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    border: "border-l-amber-500",
    dot: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
  },
  "Application Submitted": {
    badge:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    border: "border-l-blue-500",
    dot: "bg-blue-500",
    text: "text-blue-600 dark:text-blue-400",
  },
  "Offer Received": {
    badge:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
    border: "border-l-violet-500",
    dot: "bg-violet-500",
    text: "text-violet-600 dark:text-violet-400",
  },
  "Fee Paid": {
    badge:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
    border: "border-l-teal-500",
    dot: "bg-teal-500",
    text: "text-teal-600 dark:text-teal-400",
  },
  "Visa Filed": {
    badge:
      "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800",
    border: "border-l-cyan-500",
    dot: "bg-cyan-500",
    text: "text-cyan-600 dark:text-cyan-400",
  },
  "Visa Approved": {
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    border: "border-l-emerald-500",
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  "Visa Rejected": {
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
    border: "border-l-rose-500",
    dot: "bg-rose-500",
    text: "text-rose-600 dark:text-rose-400",
  },
  "Not Interested": {
    badge:
      "bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
    border: "border-l-zinc-500",
    dot: "bg-zinc-500",
    text: "text-zinc-600 dark:text-zinc-400",
  },
  GRANT: {
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    border: "border-l-emerald-600",
    dot: "bg-emerald-600",
    text: "text-emerald-700 dark:text-emerald-400",
  },
};

export const LEAD_SOURCES = [
  "Walk-in",
  "Instagram",
  "Facebook",
  "Referral",
  "Website",
  "Google Ads",
  "WhatsApp",
  "Education Fair",
  "Other",
] as const;

export const COUNTRIES_OF_INTEREST = [
  "United Kingdom",
  "Canada",
  "Australia",
  "United States",
  "Ireland",
  "Germany",
  "New Zealand",
  "France",
  "UAE",
  "Other",
] as const;

export const INTAKES = [
  "Jan 2027",
  "May 2027",
  "Sep 2027",
  "Jan 2028",
  "May 2028",
  "Sep 2028",
  "Other",
] as const;

export const COUNTRY_CODES = [
  { code: "+91", label: "IN (+91)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+1", label: "US/CA (+1)" },
  { code: "+61", label: "AU (+61)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+353", label: "IE (+353)" },
  { code: "+49", label: "DE (+49)" },
  { code: "+64", label: "NZ (+64)" },
  { code: "+92", label: "PK (+92)" },
  { code: "+977", label: "NP (+977)" },
  { code: "+880", label: "BD (+880)" },
  { code: "+94", label: "LK (+94)" },
] as const;

export const FOLLOW_UP_TYPES = [
  { value: "call", label: "Phone Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "meeting", label: "In-Person / Video Meeting" },
  { value: "email", label: "Email" },
  { value: "note", label: "General Note" },
] as const;

export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number]["value"];

export const TIMEZONE = "Asia/Kolkata";
export const SESSION_COOKIE_NAME = "nexgen_session";
