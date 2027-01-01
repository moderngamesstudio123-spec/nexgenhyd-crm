import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { AuthError, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeFollowUp, serializeStudent } from "@/lib/firestore-helpers";
import { followUpSchema } from "@/lib/validations";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const db = getAdminDb();

    const studentSnap = await db.collection("students").doc(id).get();
    if (!studentSnap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }
    const student = serializeStudent(studentSnap.id, studentSnap.data() ?? {});

    if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have permission to view this student." },
        { status: 403 }
      );
    }

    const followUpsSnap = await db
      .collection("students")
      .doc(id)
      .collection("followUps")
      .orderBy("createdAt", "desc")
      .get();

    const followUps = followUpsSnap.docs.map((doc) =>
      serializeFollowUp(doc.id, id, doc.data())
    );

    return NextResponse.json({ followUps });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/students/[id]/follow-ups error:", err);
    return NextResponse.json(
      { error: "Failed to load follow-up history." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const db = getAdminDb();

    const studentRef = db.collection("students").doc(id);
    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const student = serializeStudent(studentSnap.id, studentSnap.data() ?? {});
    if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have permission to update this student." },
        { status: 403 }
      );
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

    const followUpRef = await studentRef.collection("followUps").add({
      date: now,
      note: data.note,
      type: data.type,
      staffId: user.uid,
      staffName: user.name,
      nextFollowUpDate: data.nextFollowUpDate ?? null,
      createdAt: now,
    });

    const studentUpdates: Record<string, unknown> = { updatedAt: now };
    if (data.nextFollowUpDate !== undefined) {
      studentUpdates.nextFollowUpDate = data.nextFollowUpDate ?? null;
    }
    if (data.status) {
      studentUpdates.status = data.status;
    }
    await studentRef.update(studentUpdates);

    const createdFollowUp = await followUpRef.get();
    const updatedStudent = await studentRef.get();

    return NextResponse.json(
      {
        followUp: serializeFollowUp(
          createdFollowUp.id,
          id,
          createdFollowUp.data() ?? {}
        ),
        student: serializeStudent(updatedStudent.id, updatedStudent.data() ?? {}),
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/students/[id]/follow-ups error:", err);
    return NextResponse.json(
      { error: "Failed to add follow-up." },
      { status: 500 }
    );
  }
}
