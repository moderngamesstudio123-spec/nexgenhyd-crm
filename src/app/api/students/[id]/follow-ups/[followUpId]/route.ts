import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeFollowUp, serializeStudent } from "@/lib/firestore-helpers";
import { followUpSchema } from "@/lib/validations";

interface RouteContext {
  params: Promise<{ id: string; followUpId: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id, followUpId } = await context.params;
    const db = getAdminDb();

    const studentRef = db.collection("students").doc(id);
    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const student = serializeStudent(studentSnap.id, studentSnap.data() ?? {});
    if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have permission to edit this follow-up." },
        { status: 403 }
      );
    }

    const followUpRef = studentRef.collection("followUps").doc(followUpId);
    const followUpSnap = await followUpRef.get();
    if (!followUpSnap.exists) {
      return NextResponse.json({ error: "Follow-up not found." }, { status: 404 });
    }

    const raw = await req.json();
    const parsed = followUpSchema.safeParse(raw);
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
    const now = Timestamp.now();

    await followUpRef.update({
      note: data.note,
      type: data.type,
      nextFollowUpDate: data.nextFollowUpDate ?? null,
      updatedAt: now,
    });

    await studentRef.update({ updatedAt: now });

    const updatedSnap = await followUpRef.get();
    return NextResponse.json({
      followUp: serializeFollowUp(updatedSnap.id, id, updatedSnap.data() ?? {}),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/students/[id]/follow-ups/[followUpId] error:", err);
    return NextResponse.json(
      { error: "Failed to update follow-up." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id, followUpId } = await context.params;
    const db = getAdminDb();

    const studentRef = db.collection("students").doc(id);
    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const student = serializeStudent(studentSnap.id, studentSnap.data() ?? {});
    if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have permission to delete this follow-up." },
        { status: 403 }
      );
    }

    const followUpRef = studentRef.collection("followUps").doc(followUpId);
    const followUpSnap = await followUpRef.get();
    if (!followUpSnap.exists) {
      return NextResponse.json({ error: "Follow-up not found." }, { status: 404 });
    }

    await followUpRef.delete();
    await studentRef.update({ updatedAt: Timestamp.now() });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("DELETE /api/students/[id]/follow-ups/[followUpId] error:", err);
    return NextResponse.json(
      { error: "Failed to delete follow-up." },
      { status: 500 }
    );
  }
}
