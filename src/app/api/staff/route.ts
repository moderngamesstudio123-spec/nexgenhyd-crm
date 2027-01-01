import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { AuthError, requireApiAdmin, requireApiUser } from "@/lib/auth";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { serializeUser } from "@/lib/firestore-helpers";
import { createStaffSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const db = getAdminDb();
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "true";

    const snap = await db.collection("users").get();
    let staff = snap.docs
      .map((doc) => serializeUser(doc.id, doc.data()))
      .sort((a, b) => a.name.localeCompare(b.name));

    // Non-admins can only see active list (id/name) for display; full management is Admin only
    if (user.role !== "admin") {
      return NextResponse.json({
        staff: staff
          .filter((s) => s.uid === user.uid)
          .map(({ uid, name, role, active }) => ({ uid, name, role, active })),
      });
    }

    if (activeOnly) {
      staff = staff.filter((s) => s.active);
    }

    return NextResponse.json({ staff });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/staff error:", err);
    return NextResponse.json({ error: "Failed to load staff." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireApiAdmin();
    const raw = await req.json();
    const parsed = createStaffSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please fix the highlighted fields.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, email, password, role } = parsed.data;
    const adminAuth = getAdminAuth();
    const db = getAdminDb();

    const userRecord = await adminAuth.createUser({
      email: email.toLowerCase(),
      password,
      displayName: name,
      disabled: false,
    });

    await adminAuth.setCustomUserClaims(userRecord.uid, { role });

    const now = Timestamp.now();
    await db
      .collection("users")
      .doc(userRecord.uid)
      .set({
        uid: userRecord.uid,
        name,
        email: email.toLowerCase(),
        role,
        active: true,
        createdAt: now,
        updatedAt: now,
      });

    const createdSnap = await db.collection("users").doc(userRecord.uid).get();
    return NextResponse.json(
      { staff: serializeUser(createdSnap.id, createdSnap.data() ?? {}) },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code: unknown }).code)
        : "";
    if (code === "auth/email-already-exists") {
      return NextResponse.json(
        { error: "A staff account with this email already exists." },
        { status: 409 }
      );
    }
    console.error("POST /api/staff error:", err);
    return NextResponse.json(
      { error: "Failed to create staff account." },
      { status: 500 }
    );
  }
}
