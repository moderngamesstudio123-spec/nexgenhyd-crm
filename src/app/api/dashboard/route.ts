import { NextResponse } from "next/server";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeStudent } from "@/lib/firestore-helpers";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/constants";
import { getDateISTOffset, getTodayIST, isoToDateIST } from "@/lib/utils";
import type { DashboardSummary, Student } from "@/lib/types";

export async function GET() {
  try {
    const user = await requireApiUser();
    const db = getAdminDb();

    let query: FirebaseFirestore.Query = db.collection("students");
    if (user.role !== "admin") {
      query = query.where("assignedCounselorId", "==", user.uid);
    }

    const snap = await query.get();
    const students: Student[] = snap.docs.map((doc) =>
      serializeStudent(doc.id, doc.data())
    );

    const today = getTodayIST();
    const tomorrow = getDateISTOffset(1);
    const in7 = getDateISTOffset(7);
    const in14 = getDateISTOffset(14);

    const statusCounts = Object.fromEntries(
      APPLICATION_STATUSES.map((s) => [s, 0])
    ) as Record<ApplicationStatus, number>;

    let newToday = 0;
    let overdueFollowUps = 0;
    let todayFollowUps = 0;
    let deadlinesNext14Days = 0;

    const upcomingToday: Student[] = [];
    const upcomingTomorrow: Student[] = [];
    const upcomingNext7Days: Student[] = [];
    const upcomingNext14Days: Student[] = [];

    for (const s of students) {
      if (s.status in statusCounts) {
        statusCounts[s.status] += 1;
      }

      if (isoToDateIST(s.createdAt) === today) {
        newToday += 1;
      }

      const isClosed =
        s.status === "Closed" ||
        s.status === "Not Interested" ||
        s.status === "Visa Approved" ||
        s.status === "Visa Rejected";

      if (s.nextFollowUpDate && !isClosed) {
        if (s.nextFollowUpDate < today) overdueFollowUps += 1;
        else if (s.nextFollowUpDate === today) todayFollowUps += 1;
      }

      if (s.applicationDeadline && !isClosed) {
        if (s.applicationDeadline >= today && s.applicationDeadline <= in14) {
          deadlinesNext14Days += 1;
          upcomingNext14Days.push(s);
        }
        if (s.applicationDeadline === today) {
          upcomingToday.push(s);
        } else if (s.applicationDeadline === tomorrow) {
          upcomingTomorrow.push(s);
        }
        if (s.applicationDeadline >= today && s.applicationDeadline <= in7) {
          upcomingNext7Days.push(s);
        }
      }
    }

    const byDeadline = (a: Student, b: Student) =>
      (a.applicationDeadline ?? "9999-12-31").localeCompare(
        b.applicationDeadline ?? "9999-12-31"
      );

    const recentStudents = [...students]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    const summary: DashboardSummary = {
      totalStudents: students.length,
      newToday,
      overdueFollowUps,
      todayFollowUps,
      deadlinesNext14Days,
      statusCounts,
      upcomingDeadlines: {
        today: upcomingToday.sort(byDeadline),
        tomorrow: upcomingTomorrow.sort(byDeadline),
        next7Days: upcomingNext7Days.sort(byDeadline),
        next14Days: upcomingNext14Days.sort(byDeadline),
      },
      recentStudents,
    };

    return NextResponse.json(summary);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard summary." },
      { status: 500 }
    );
  }
}
