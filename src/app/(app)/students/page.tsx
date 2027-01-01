import { requirePageUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeUser } from "@/lib/firestore-helpers";
import { StudentsTableClient } from "@/components/students-table-client";

export default async function StudentsPage() {
  const user = await requirePageUser();

  let counselors: Array<{ uid: string; name: string }> = [
    { uid: user.uid, name: user.name },
  ];

  if (user.role === "admin") {
    const snap = await getAdminDb()
      .collection("users")
      .where("active", "==", true)
      .get();
    counselors = snap.docs
      .map((d) => serializeUser(d.id, d.data()))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((u) => ({ uid: u.uid, name: u.name }));
  }

  return <StudentsTableClient currentUser={user} counselors={counselors} />;
}
