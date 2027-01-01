import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { AuthError, requireApiAdmin } from "@/lib/auth";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { serializeUser } from "@/lib/firestore-helpers";
import { updateStaffSchema } from "@/lib/validations";

interface RouteContext {
  params: Promise<{ uid: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const admin = await requireApiAdmin();
    const { uid } = await context.params;
    const raw = await req.json();
    const parsed = updateStaffSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload." },
        { status: 400 }
      );
    }

    // Prevent an Admin from accidentally locking themselves out
    if (uid === admin.uid && parsed.data.active === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own Admin account." },
        { status: 400 }
      );
    }
    if (uid === admin.uid && parsed.data.role === "counselor") {
      return NextResponse.json(
        { error: "You cannot remove your own Admin role." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const adminAuth = getAdminAuth();
    const userRef = db.collection("users").doc(uid);
    const snap = await userRef.get();

    if (!snap.exists) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = { updatedAt: Timestamp.now() };
    if (parsed.data.name) {
      updates.name = parsed.data.name;
      await adminAuth.updateUser(uid, { displayName: parsed.data.name });
    }
    if (parsed.data.role) {
      updates.role = parsed.data.role;
      await adminAuth.setCustomUserClaims(uid, { role: parsed.data.role });
    }
    if (typeof parsed.data.active === "boolean") {
      updates.active = parsed.data.active;
      await adminAuth.updateUser(uid, { disabled: !parsed.data.active });
      if (!parsed.data.active) {
        // Immediately revoke active sessions when deactivated
        await adminAuth.revokeRefreshTokens(uid);
      }
    }

    await userRef.update(updates);
    const updatedSnap = await userRef.get();

    return NextResponse.json({
      staff: serializeUser(updatedSnap.id, updatedSnap.data() ?? {}),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/staff/[uid] error:", err);
    return NextResponse.json(
      { error: "Failed to update staff member." },
      { status: 500 }
    );
  }
}
