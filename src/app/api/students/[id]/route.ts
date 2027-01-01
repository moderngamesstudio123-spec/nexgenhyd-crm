import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { AuthError, requireApiAdmin, requireApiUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeStudent, serializeUser } from "@/lib/firestore-helpers";
import { studentSchema } from "@/lib/validations";
import { normalizePhone } from "@/lib/utils";
import { APPLICATION_STATUSES } from "@/lib/constants";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;

    const snap = await getAdminDb().collection("students").doc(id).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const student = serializeStudent(snap.id, snap.data() ?? {});

    // Role enforcement: Counselors can only view their own assigned students
    if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have permission to view this student." },
        { status: 403 }
      );
    }

    return NextResponse.json({ student });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/students/[id] error:", err);
    return NextResponse.json({ error: "Failed to load student." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const db = getAdminDb();

    const docRef = db.collection("students").doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const existing = serializeStudent(snap.id, snap.data() ?? {});
    if (user.role !== "admin" && existing.assignedCounselorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have permission to edit this student." },
        { status: 403 }
      );
    }

    const body = await req.json();

    // Quick partial update path (used by inline reassignment, reschedule, mark done, status change)
    if (body?.quickUpdate === true) {
      const updates: Record<string, unknown> = { updatedAt: Timestamp.now() };

      if ("nextFollowUpDate" in body) {
        if (
          body.nextFollowUpDate === null ||
          (typeof body.nextFollowUpDate === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(body.nextFollowUpDate))
        ) {
          updates.nextFollowUpDate = body.nextFollowUpDate;
        }
      }

      if ("status" in body && APPLICATION_STATUSES.includes(body.status)) {
        updates.status = body.status;
      }

      if ("assignedCounselorId" in body && typeof body.assignedCounselorId === "string") {
        if (user.role !== "admin") {
          return NextResponse.json(
            { error: "Only Admins can reassign students." },
            { status: 403 }
          );
        }
        if (!body.assignedCounselorId || body.assignedCounselorId === "unassigned") {
          updates.assignedCounselorId = "";
          updates.assignedCounselorName = "Unassigned";
        } else {
          const counselorSnap = await db
            .collection("users")
            .doc(body.assignedCounselorId)
            .get();
          if (!counselorSnap.exists) {
            return NextResponse.json(
              { error: "Selected counselor was not found." },
              { status: 400 }
            );
          }
          const counselor = serializeUser(
            counselorSnap.id,
            counselorSnap.data() ?? {}
          );
          updates.assignedCounselorId = counselor.uid;
          updates.assignedCounselorName = counselor.name;
        }
      }

      await docRef.update(updates);

      // Optional follow-up log when marking done or rescheduling
      if (typeof body.logNote === "string" && body.logNote.trim()) {
        const now = Timestamp.now();
        await docRef.collection("followUps").add({
          date: now,
          note: body.logNote.trim(),
          type: "note",
          staffId: user.uid,
          staffName: user.name,
          nextFollowUpDate:
            "nextFollowUpDate" in updates ? updates.nextFollowUpDate : null,
          createdAt: now,
        });
      }

      const updatedSnap = await docRef.get();
      return NextResponse.json({
        student: serializeStudent(updatedSnap.id, updatedSnap.data() ?? {}),
      });
    }

    // Full edit validation
    const parsed = studentSchema.safeParse(body);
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
    let assignedCounselorId = existing.assignedCounselorId;
    let assignedCounselorName = existing.assignedCounselorName;

    // Only Admins may reassign students to another counselor or unassign
    if (user.role === "admin") {
      if (!data.assignedCounselorId || data.assignedCounselorId === "unassigned") {
        assignedCounselorId = "";
        assignedCounselorName = "Unassigned";
      } else if (data.assignedCounselorId !== existing.assignedCounselorId) {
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

    await docRef.update({
      fullName: data.fullName,
      phoneCountryCode: data.phoneCountryCode,
      phoneNumber: data.phoneNumber,
      phoneNormalized: normalizePhone(data.phoneCountryCode, data.phoneNumber),
      email: data.email.trim(),
      emailLower: data.email.trim().toLowerCase(),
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
      updatedAt: Timestamp.now(),
    });

    const updatedSnap = await docRef.get();
    return NextResponse.json({
      student: serializeStudent(updatedSnap.id, updatedSnap.data() ?? {}),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/students/[id] error:", err);
    return NextResponse.json({ error: "Failed to update student." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const db = getAdminDb();

    const docRef = db.collection("students").doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    // Delete nested follow-ups first
    const followUpsSnap = await docRef.collection("followUps").get();
    if (!followUpsSnap.empty) {
      const batch = db.batch();
      followUpsSnap.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }

    await docRef.delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("DELETE /api/students/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete student." }, { status: 500 });
  }
}
