import type { ApplicationStatus, FollowUpType } from "./constants";

export type UserRole = "admin" | "counselor";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Student {
  id: string;
  fullName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  phoneNormalized: string;
  email: string;
  emailLower: string;
  countryOfInterest: string;
  course: string;
  university: string;
  intake: string;
  leadSource: string;
  assignedCounselorId: string;
  assignedCounselorName: string;
  status: ApplicationStatus;
  applicationDeadline: string | null; // YYYY-MM-DD (IST)
  nextFollowUpDate: string | null; // YYYY-MM-DD (IST)
  notes: string;
  createdById: string;
  createdByName: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface FollowUp {
  id: string;
  studentId: string;
  date: string; // ISO string
  note: string;
  type: FollowUpType;
  staffId: string;
  staffName: string;
  nextFollowUpDate: string | null; // YYYY-MM-DD (IST)
  createdAt: string; // ISO string
}

export interface DashboardSummary {
  totalStudents: number;
  newToday: number;
  overdueFollowUps: number;
  todayFollowUps: number;
  deadlinesNext14Days: number;
  statusCounts: Record<ApplicationStatus, number>;
  upcomingDeadlines: {
    today: Student[];
    tomorrow: Student[];
    next7Days: Student[];
    next14Days: Student[];
  };
  recentStudents: Student[];
}

export interface DuplicateCheckResult {
  phoneMatch: Pick<Student, "id" | "fullName" | "phoneNormalized" | "assignedCounselorName"> | null;
  emailMatch: Pick<Student, "id" | "fullName" | "email" | "assignedCounselorName"> | null;
}

export interface ReminderCounts {
  overdue: number;
  today: number;
  total: number;
}
