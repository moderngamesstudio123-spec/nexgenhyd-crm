import { NextResponse } from "next/server";
import { isFirebaseAdminConfigured, isFirebaseClientConfigured } from "@/lib/env";

export async function GET() {
  const clientOk = isFirebaseClientConfigured();
  const adminEnvOk = isFirebaseAdminConfigured();

  let adminImportOk = false;
  let adminInitOk = false;
  let errorMessage: string | null = null;

  try {
    await import("firebase-admin/app");
    adminImportOk = true;
    const { getAdminAuth } = await import("@/lib/firebase/admin");
    getAdminAuth();
    adminInitOk = true;
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : String(err);
  }

  return NextResponse.json({
    ok: clientOk && adminEnvOk && adminInitOk,
    clientOk,
    adminEnvOk,
    adminImportOk,
    adminInitOk,
    errorMessage,
  });
}
