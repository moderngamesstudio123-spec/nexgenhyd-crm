import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeStudent, serializeUser } from "@/lib/firestore-helpers";
import { StudentForm } from "@/components/student-form";

export default async function EditStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  const db = getAdminDb();
  const snap = await db.collection("students").doc(id).get();
  if (!snap.exists) {
    notFound();
  }

  const student = serializeStudent(snap.id, snap.data() ?? {});

  // Enforce counselor isolation on the server before rendering
  if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
    redirect("/students");
  }

  let counselors: Array<{ uid: string; name: string; role: string }> = [
    { uid: user.uid, name: user.name, role: user.role },
  ];

  if (user.role === "admin") {
    const usersSnap = await db
      .collection("users")
      .where("active", "==", true)
      .get();
    counselors = usersSnap.docs
      .map((d) => serializeUser(d.id, d.data()))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((u) => ({ uid: u.uid, name: u.name, role: u.role }));
  }

  return (
    <StudentForm
      mode="edit"
      currentUser={user}
      counselors={counselors}
      initialStudent={student}
    />
  );
}
