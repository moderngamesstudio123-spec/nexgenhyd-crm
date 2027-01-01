import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { serializeUser } from "@/lib/firestore-helpers";
import type { UserProfile } from "@/lib/types";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

/**
 * Verifies the HTTP-only Firebase session cookie and loads the user's Firestore profile.
 * Returns null if unauthenticated, expired, or deactivated.
 */
export async function getSessionUser(): Promise<UserProfile | null> {
  if (!isFirebaseAdminConfigured()) return null;

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) return null;

  try {
    const decoded = await getAdminAuth().verifySessionCookie(sessionCookie, true);
    const snap = await getAdminDb().collection("users").doc(decoded.uid).get();
    if (!snap.exists) return null;

    const profile = serializeUser(snap.id, snap.data() ?? {});
    if (!profile.active) return null;
    return profile;
  } catch {
    return null;
  }
}

/**
 * For Server Components / pages: redirects logged-out users to /login.
 */
export async function requirePageUser(): Promise<UserProfile> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * For Server Components / Admin pages: redirects non-admins to /.
 */
export async function requirePageAdmin(): Promise<UserProfile> {
  const user = await requirePageUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

/**
 * For API Route Handlers: throws AuthError(401) if unauthenticated or deactivated.
 */
export async function requireApiUser(): Promise<UserProfile> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  return user;
}

/**
 * For Admin-only API Route Handlers: throws AuthError(403) if not admin.
 */
export async function requireApiAdmin(): Promise<UserProfile> {
  const user = await requireApiUser();
  if (user.role !== "admin") {
    throw new AuthError("Admin access required", 403);
  }
  return user;
}
