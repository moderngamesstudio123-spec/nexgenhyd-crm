import { requirePageUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeUser } from "@/lib/firestore-helpers";
import { StudentForm } from "@/components/student-form";

export default async function NewStudentPage() {
  const user = await requirePageUser();

  let counselors: Array<{ uid: string; name: string; role: string }> = [
    { uid: user.uid, name: user.name, role: user.role },
  ];

  if (user.role === "admin") {
    const snap = await getAdminDb()
      .collection("users")
      .where("active", "==", true)
      .get();
    counselors = snap.docs
      .map((d) => serializeUser(d.id, d.data()))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((u) => ({ uid: u.uid, name: u.name, role: u.role }));
  }

  return (
    <StudentForm
      mode="create"
      currentUser={user}
      counselors={counselors}
    />
  );
}
