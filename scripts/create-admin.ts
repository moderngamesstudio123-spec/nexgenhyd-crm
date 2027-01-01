/**
 * One-time CLI script to create the first Admin account in Firebase Auth & Firestore.
 *
 * Usage:
 *   1. Ensure .env.local contains FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY
 *   2. Run:
 *      npx tsx scripts/create-admin.ts "Your Name" "admin@yourdomain.com" "StrongPassword123!"
 *
 * NEVER hardcode credentials in this file.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvLocal();

  const [, , name, email, password] = process.argv;
  if (!name || !email || !password) {
    console.error(
      'Usage: npx tsx scripts/create-admin.ts "Full Name" "email@example.com" "StrongPassword123!"'
    );
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Error: Password must be at least 8 characters long.");
    process.exit(1);
  }

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "Error: Missing FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, or FIREBASE_ADMIN_PRIVATE_KEY in .env.local"
    );
    process.exit(1);
  }

  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });

  const auth = getAuth();
  const db = getFirestore();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Found existing Firebase Auth user for ${email} (uid: ${userRecord.uid}). Updating role to admin...`);
  } catch {
    userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
      disabled: false,
    });
    console.log(`Created Firebase Auth user for ${email} (uid: ${userRecord.uid}).`);
  }

  await auth.setCustomUserClaims(userRecord.uid, { role: "admin" });

  const now = Timestamp.now();
  await db
    .collection("users")
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: "admin",
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

  console.log("Admin user is ready in Firebase Auth and Cloud Firestore!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to create admin:", err);
  process.exit(1);
});
