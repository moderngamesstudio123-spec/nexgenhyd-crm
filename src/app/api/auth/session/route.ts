import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/auth";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { serializeUser } from "@/lib/firestore-helpers";

const SESSION_EXPIRES_IN_MS = 1000 * 60 * 60 * 24 * 5; // 5 days

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Server Firebase Admin credentials are not configured yet." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const idToken = typeof body?.idToken === "string" ? body.idToken : "";
    if (!idToken) {
      return NextResponse.json({ error: "Missing ID token." }, { status: 400 });
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);

    const userSnap = await getAdminDb().collection("users").doc(decoded.uid).get();
    if (!userSnap.exists) {
      return NextResponse.json(
        {
          error:
            "Your account does not have CRM access. Please ask your Admin to add you as staff.",
        },
        { status: 403 }
      );
    }

    const profile = serializeUser(userSnap.id, userSnap.data() ?? {});
    if (!profile.active) {
      return NextResponse.json(
        {
          error:
            "Your account has been deactivated. Please contact your Admin.",
        },
        { status: 403 }
      );
    }

    // Keep Firebase custom claim in sync with Firestore role
    if (decoded.role !== profile.role) {
      await adminAuth.setCustomUserClaims(profile.uid, { role: profile.role });
    }

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_EXPIRES_IN_MS,
    });

    const response = NextResponse.json({ user: profile });
    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_EXPIRES_IN_MS / 1000),
    });

    return response;
  } catch (err) {
    console.error("Session creation error:", err);
    return NextResponse.json(
      { error: "Invalid or expired login session. Please try again." },
      { status: 401 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
