import { requirePageAdmin } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeUser } from "@/lib/firestore-helpers";
import { StaffManagementClient } from "@/components/staff-management-client";

export default async function StaffPage() {
  const admin = await requirePageAdmin();

  const snap = await getAdminDb().collection("users").get();
  const staff = snap.docs
    .map((d) => serializeUser(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <StaffManagementClient
      currentUserId={admin.uid}
      initialStaff={staff}
    />
  );
}
