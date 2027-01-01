import { NextResponse } from "next/server";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeStudent } from "@/lib/firestore-helpers";
import { getDateISTOffset, getTodayIST } from "@/lib/utils";
import type { Student } from "@/lib/types";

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
    const in30 = getDateISTOffset(30);

    const isClosed = (s: Student) =>
      s.status === "Closed" ||
      s.status === "Not Interested" ||
      s.status === "Visa Approved" ||
      s.status === "Visa Rejected";

    const overdue: Student[] = [];
    const todayList: Student[] = [];
    const next7Days: Student[] = [];
    const upcomingDeadlines: Student[] = [];

    for (const s of students) {
      if (isClosed(s)) continue;

      if (s.nextFollowUpDate) {
        if (s.nextFollowUpDate < today) {
          overdue.push(s);
        } else if (s.nextFollowUpDate === today) {
          todayList.push(s);
        } else if (s.nextFollowUpDate >= tomorrow && s.nextFollowUpDate <= in7) {
          next7Days.push(s);
        }
      }

      if (s.applicationDeadline && s.applicationDeadline >= today && s.applicationDeadline <= in30) {
        upcomingDeadlines.push(s);
      }
    }

    const byFollowUp = (a: Student, b: Student) =>
      (a.nextFollowUpDate ?? "9999-12-31").localeCompare(
        b.nextFollowUpDate ?? "9999-12-31"
      );
    const byDeadline = (a: Student, b: Student) =>
      (a.applicationDeadline ?? "9999-12-31").localeCompare(
        b.applicationDeadline ?? "9999-12-31"
      );

    overdue.sort(byFollowUp);
    todayList.sort(byFollowUp);
    next7Days.sort(byFollowUp);
    upcomingDeadlines.sort(byDeadline);

    return NextResponse.json({
      overdue,
      today: todayList,
      next7Days,
      upcomingDeadlines,
      counts: {
        overdue: overdue.length,
        today: todayList.length,
        total: overdue.length + todayList.length,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/reminders error:", err);
    return NextResponse.json(
      { error: "Failed to load reminders." },
      { status: 500 }
    );
  }
}
