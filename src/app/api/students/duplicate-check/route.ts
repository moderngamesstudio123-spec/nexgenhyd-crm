import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { normalizePhone } from "@/lib/utils";
import type { DuplicateCheckResult } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const db = getAdminDb();

    const countryCode = req.nextUrl.searchParams.get("countryCode") ?? "+91";
    const phone = req.nextUrl.searchParams.get("phone") ?? "";
    const email = (req.nextUrl.searchParams.get("email") ?? "").trim().toLowerCase();
    const excludeId = req.nextUrl.searchParams.get("excludeId") ?? "";

    const result: DuplicateCheckResult = {
      phoneMatch: null,
      emailMatch: null,
    };

    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length >= 6) {
      const normalized = normalizePhone(countryCode, phoneDigits);
      const snap = await db
        .collection("students")
        .where("phoneNormalized", "==", normalized)
        .limit(5)
        .get();
      const match = snap.docs.find((d) => d.id !== excludeId);
      if (match) {
        const data = match.data();
        const canView =
          user.role === "admin" || data.assignedCounselorId === user.uid;
        result.phoneMatch = {
          id: canView ? match.id : "",
          fullName: String(data.fullName ?? "Existing student"),
          phoneNormalized: String(data.phoneNormalized ?? ""),
          assignedCounselorName: String(data.assignedCounselorName ?? "Staff"),
        };
      }
    }

    if (email && email.includes("@")) {
      const snap = await db
        .collection("students")
        .where("emailLower", "==", email)
        .limit(5)
        .get();
      const match = snap.docs.find((d) => d.id !== excludeId);
      if (match) {
        const data = match.data();
        const canView =
          user.role === "admin" || data.assignedCounselorId === user.uid;
        result.emailMatch = {
          id: canView ? match.id : "",
          fullName: String(data.fullName ?? "Existing student"),
          email: String(data.email ?? ""),
          assignedCounselorName: String(data.assignedCounselorName ?? "Staff"),
        };
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/students/duplicate-check error:", err);
    return NextResponse.json({ error: "Duplicate check failed." }, { status: 500 });
  }
}
