import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeFollowUp, serializeStudent } from "@/lib/firestore-helpers";
import { formatDateDDMMYYYY, getTodayIST, isoToDateIST } from "@/lib/utils";
import type { FollowUp, Student } from "@/lib/types";

export interface DailyReportFollowUpItem extends FollowUp {
  studentName: string;
  studentCountry: string;
  studentStatus: string;
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const db = getAdminDb();

    const dateParam = req.nextUrl.searchParams.get("date");
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam
        : getTodayIST();

    let studentsQuery: FirebaseFirestore.Query = db.collection("students");
    if (user.role !== "admin") {
      studentsQuery = studentsQuery.where("assignedCounselorId", "==", user.uid);
    }

    const studentsSnap = await studentsQuery.get();
    const students: Student[] = studentsSnap.docs.map((doc) =>
      serializeStudent(doc.id, doc.data())
    );

    const newLeads = students.filter(
      (s) => isoToDateIST(s.createdAt) === targetDate
    );

    const updatedToday = students
      .filter(
        (s) =>
          isoToDateIST(s.updatedAt) === targetDate &&
          isoToDateIST(s.createdAt) !== targetDate
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const isClosed = (s: Student) =>
      s.status === "GRANT" ||
      s.status === "Not Interested" ||
      s.status === "Visa Approved" ||
      s.status === "Visa Rejected";

    const overdueCount = students.filter(
      (s) => !isClosed(s) && s.nextFollowUpDate && s.nextFollowUpDate < targetDate
    ).length;

    const dueOnDateCount = students.filter(
      (s) => !isClosed(s) && s.nextFollowUpDate === targetDate
    ).length;

    // Fetch follow-ups logged on targetDate for the scoped students
    const followUpsDone: DailyReportFollowUpItem[] = [];
    await Promise.all(
      students.map(async (student) => {
        const fuSnap = await db
          .collection("students")
          .doc(student.id)
          .collection("followUps")
          .get();
        for (const doc of fuSnap.docs) {
          const fu = serializeFollowUp(doc.id, student.id, doc.data());
          if (isoToDateIST(fu.date) === targetDate) {
            followUpsDone.push({
              ...fu,
              studentName: student.fullName,
              studentCountry: student.countryOfInterest,
              studentStatus: student.status,
            });
          }
        }
      })
    );

    followUpsDone.sort((a, b) => b.date.localeCompare(a.date));

    const formattedDate = formatDateDDMMYYYY(targetDate);
    const lines: string[] = [
      `*NexGen Education & Migration — Daily Work Report*`,
      `Date: ${formattedDate} (IST)`,
      `Prepared by: ${user.name} (${user.role === "admin" ? "Admin" : "Counselor"})`,
      ``,
      `📊 *Daily Summary*`,
      `• New Leads Added: ${newLeads.length}`,
      `• Files Updated Today: ${updatedToday.length}`,
      `• Follow-ups Completed: ${followUpsDone.length}`,
      `• Pending Follow-ups (${formattedDate}): ${dueOnDateCount}`,
      `• Overdue Follow-ups: ${overdueCount}`,
      `• Total Active Students: ${students.filter((s) => !isClosed(s)).length}`,
    ];

    if (newLeads.length > 0) {
      lines.push(``, `🆕 *New Leads (${newLeads.length})*`);
      newLeads.slice(0, 15).forEach((s, idx) => {
        lines.push(
          `${idx + 1}. ${s.fullName} — ${s.countryOfInterest} (${s.phoneNormalized}) [${s.status}]`
        );
      });
    }

    if (updatedToday.length > 0) {
      lines.push(``, `📝 *Files Updated (${updatedToday.length})*`);
      updatedToday.slice(0, 15).forEach((s, idx) => {
        lines.push(`${idx + 1}. ${s.fullName} — [${s.status}] (${s.assignedCounselorName || "Unassigned"})`);
      });
    }

    if (followUpsDone.length > 0) {
      lines.push(``, `✅ *Follow-ups Logged (${followUpsDone.length})*`);
      followUpsDone.slice(0, 15).forEach((f, idx) => {
        lines.push(`${idx + 1}. ${f.studentName}: ${f.note}`);
      });
    }

    return NextResponse.json({
      date: targetDate,
      formattedDate,
      totalStudents: students.length,
      newLeads,
      updatedToday,
      followUpsDone,
      overdueCount,
      dueOnDateCount,
      whatsappText: lines.join("\n"),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/daily-report error:", err);
    return NextResponse.json(
      { error: "Failed to load daily report." },
      { status: 500 }
    );
  }
}
