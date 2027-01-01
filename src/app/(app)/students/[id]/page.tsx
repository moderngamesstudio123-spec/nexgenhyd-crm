import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { requirePageUser } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeFollowUp, serializeStudent } from "@/lib/firestore-helpers";
import { StudentProfileClient } from "@/components/student-profile-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  const db = getAdminDb();
  const studentSnap = await db.collection("students").doc(id).get();
  if (!studentSnap.exists) {
    notFound();
  }

  const student = serializeStudent(studentSnap.id, studentSnap.data() ?? {});

  // Enforce counselor isolation on the server
  if (user.role !== "admin" && student.assignedCounselorId !== user.uid) {
    return (
      <Card className="max-w-lg mx-auto mt-12 p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">Access Restricted</h1>
        <p className="text-sm text-muted-foreground">
          You can only view students assigned to you. This student is assigned to
          another counselor.
        </p>
        <Button asChild>
          <Link href="/students">Back to My Students</Link>
        </Button>
      </Card>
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

  return (
    <StudentProfileClient
      currentUser={user}
      initialStudent={student}
      initialFollowUps={followUps}
    />
  );
}
