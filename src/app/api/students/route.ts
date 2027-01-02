import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeStudent, serializeUser } from "@/lib/firestore-helpers";
import { studentSchema } from "@/lib/validations";
import { normalizePhone, getTodayIST, isoToDateIST } from "@/lib/utils";
import type { Student } from "@/lib/types";

function compareStrings(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const db = getAdminDb();

    const params = req.nextUrl.searchParams;
    const search = (params.get("search") ?? "").trim().toLowerCase();
    const status = (params.get("status") ?? "").trim();
    const country = (params.get("country") ?? "").trim();
    const intake = (params.get("intake") ?? "").trim();
    const counselorId = (params.get("counselorId") ?? "").trim();
    const todayOnly = params.get("todayOnly") === "true";
    const sortBy = (params.get("sortBy") ?? "updatedAt").trim();
    const sortDir = params.get("sortDir") === "asc" ? "asc" : "desc";
    const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, Number.parseInt(params.get("pageSize") ?? "10", 10) || 10)
    );

    // Role enforcement: Counselors can NEVER query other counselors' students
    let query: FirebaseFirestore.Query = db.collection("students");
    if (user.role !== "admin") {
      query = query.where("assignedCounselorId", "==", user.uid);
    } else if (counselorId === "unassigned") {
      query = query.where("assignedCounselorId", "==", "");
    } else if (counselorId && counselorId !== "all") {
      query = query.where("assignedCounselorId", "==", counselorId);
    }

    const snapshot = await query.get();
    let students: Student[] = snapshot.docs.map((doc) =>
      serializeStudent(doc.id, doc.data())
    );

    if (status && status !== "all") {
      students = students.filter((s) => s.status === status);
    }
    if (country && country !== "all") {
      students = students.filter((s) => s.countryOfInterest === country);
    }
    if (intake && intake !== "all") {
      students = students.filter((s) => s.intake === intake);
    }
    if (todayOnly) {
      const today = getTodayIST();
      students = students.filter(
        (s) =>
          isoToDateIST(s.createdAt) === today ||
          isoToDateIST(s.updatedAt) === today
      );
    }
    if (search) {
      students = students.filter((s) => {
        return (
          s.fullName.toLowerCase().includes(search) ||
          s.emailLower.includes(search) ||
          s.phoneNormalized.toLowerCase().includes(search) ||
          s.phoneNumber.includes(search) ||
          s.university.toLowerCase().includes(search) ||
          s.course.toLowerCase().includes(search) ||
          s.countryOfInterest.toLowerCase().includes(search)
        );
      });
    }

    students.sort((a, b) => {
      let result = 0;
      switch (sortBy) {
        case "fullName":
          result = compareStrings(a.fullName, b.fullName);
          break;
        case "status":
          result = compareStrings(a.status, b.status);
          break;
        case "applicationDeadline":
          result = (a.applicationDeadline ?? "9999-12-31").localeCompare(
            b.applicationDeadline ?? "9999-12-31"
          );
          break;
        case "nextFollowUpDate":
          result = (a.nextFollowUpDate ?? "9999-12-31").localeCompare(
            b.nextFollowUpDate ?? "9999-12-31"
          );
          break;
        case "updatedAt":
          result = a.updatedAt.localeCompare(b.updatedAt);
          break;
        case "createdAt":
        default:
          result = a.createdAt.localeCompare(b.createdAt);
          break;
      }
      return sortDir === "asc" ? result : -result;
    });

    const total = students.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = students.slice(start, start + pageSize);

    return NextResponse.json({
      items,
      total,
      page: safePage,
      pageSize,
      totalPages,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/students error:", err);
    return NextResponse.json(
      { error: "Failed to load students." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const raw = await req.json();
    const parsed = studentSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please fix the highlighted fields.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getAdminDb();

    // Role enforcement: Counselors can only assign new students to themselves
    let assignedCounselorId = user.uid;
    let assignedCounselorName = user.name;

    if (user.role === "admin") {
      if (!data.assignedCounselorId || data.assignedCounselorId === "unassigned") {
        assignedCounselorId = "";
        assignedCounselorName = "Unassigned";
      } else {
        const counselorSnap = await db
          .collection("users")
          .doc(data.assignedCounselorId)
          .get();
        if (!counselorSnap.exists) {
          return NextResponse.json(
            { error: "Selected counselor was not found." },
            { status: 400 }
          );
        }
        const counselor = serializeUser(counselorSnap.id, counselorSnap.data() ?? {});
        assignedCounselorId = counselor.uid;
        assignedCounselorName = counselor.name;
      }
    }

    const phoneNormalized = normalizePhone(data.phoneCountryCode, data.phoneNumber);
    const emailLower = data.email.trim().toLowerCase();
    const now = Timestamp.now();

    const docRef = await db.collection("students").add({
      fullName: data.fullName,
      phoneCountryCode: data.phoneCountryCode,
      phoneNumber: data.phoneNumber,
      phoneNormalized,
      email: data.email.trim(),
      emailLower,
      countryOfInterest: data.countryOfInterest,
      course: data.course ?? "",
      university: data.university ?? "",
      intake: data.intake,
      leadSource: data.leadSource,
      assignedCounselorId,
      assignedCounselorName,
      status: data.status,
      applicationDeadline: data.applicationDeadline ?? null,
      nextFollowUpDate: data.nextFollowUpDate ?? null,
      notes: data.notes ?? "",
      createdById: user.uid,
      createdByName: user.name,
      createdAt: now,
      updatedAt: now,
    });

    const createdSnap = await docRef.get();
    return NextResponse.json(
      { student: serializeStudent(createdSnap.id, createdSnap.data() ?? {}) },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/students error:", err);
    return NextResponse.json(
      { error: "Failed to save student." },
      { status: 500 }
    );
  }
}
