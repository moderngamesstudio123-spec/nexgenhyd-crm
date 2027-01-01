import { NextResponse } from "next/server";
import { AuthError, requireApiAdmin } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeStudent } from "@/lib/firestore-helpers";
import { escapeCsvCell, formatDateDDMMYYYY, getTodayIST } from "@/lib/utils";

export async function GET() {
  try {
    await requireApiAdmin();
    const db = getAdminDb();

    const snap = await db.collection("students").get();
    const students = snap.docs
      .map((doc) => serializeStudent(doc.id, doc.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const headers = [
      "Full Name",
      "Phone",
      "Email",
      "Country of Interest",
      "Course",
      "University",
      "Intake",
      "Lead Source",
      "Assigned Counselor",
      "Application Status",
      "Application Deadline",
      "Next Follow-up Date",
      "Created On",
      "Created By",
      "Notes",
    ];

    const rows = students.map((s) =>
      [
        s.fullName,
        s.phoneNormalized,
        s.email,
        s.countryOfInterest,
        s.course,
        s.university,
        s.intake,
        s.leadSource,
        s.assignedCounselorName,
        s.status,
        s.applicationDeadline ? formatDateDDMMYYYY(s.applicationDeadline) : "",
        s.nextFollowUpDate ? formatDateDDMMYYYY(s.nextFollowUpDate) : "",
        formatDateDDMMYYYY(s.createdAt),
        s.createdByName,
        s.notes,
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csv = [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
    const filename = `nexgen-students-${getTodayIST()}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/students/export error:", err);
    return NextResponse.json({ error: "CSV export failed." }, { status: 500 });
  }
}
