/**
 * Imports student leads from a Google Sheet CSV export into Cloud Firestore.
 *
 * Usage:
 *   npx tsx scripts/import-sheet.ts --dry-run
 *   npx tsx scripts/import-sheet.ts
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import type { ApplicationStatus } from "../src/lib/constants";

const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1vp83gjs5tWcV1TPmgZWxp2MCZEvm16Pys7hbGhG7e2Q/export?format=csv&gid=330205359";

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

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cell += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell.trim());
        if (row.some((x) => x !== "")) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += c;
      }
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell.trim());
    if (row.some((x) => x !== "")) rows.push(row);
  }
  return rows;
}

function mapStatus(raw: string): ApplicationStatus {
  const s = raw.trim().toLowerCase();
  if (!s || s === "new lead" || s === "new" || s === "new enquiry") {
    return "New Enquiry";
  }
  if (s.includes("contacted") || s.includes("callback") || s.includes("counsell") || s.includes("counsel")) {
    return "Counselling Done";
  }
  if (s.includes("doc") || s.includes("hold") || s.includes("pending")) {
    return "Documents Pending";
  }
  if (s.includes("submitted") || s.includes("applied")) {
    return "Application Submitted";
  }
  if (s.includes("offer")) return "Offer Received";
  if (s.includes("fee") || s.includes("paid")) return "Fee Paid";
  if (s.includes("visa filed")) return "Visa Filed";
  if (s.includes("visa approved") || s.includes("visa received")) return "Visa Approved";
  if (s.includes("visa rejected") || s.includes("rejected")) return "Visa Rejected";
  if (s.includes("closed") || s.includes("not interested") || s.includes("lost")) return "Not Interested";
  return "New Enquiry";
}

function mapCountry(raw: string): string {
  const c = raw.trim().toLowerCase();
  if (!c) return "Other";
  if (c === "uk" || c === "u.k" || c === "united kingdom" || c === "scotland" || c === "england") {
    return "United Kingdom";
  }
  if (c.includes("canada")) return "Canada";
  if (c.includes("australia") || c === "aus") return "Australia";
  if (c.includes("usa") || c.includes("us") || c.includes("united states") || c.includes("america")) {
    return "United States";
  }
  if (c.includes("ireland")) return "Ireland";
  if (c.includes("germany")) return "Germany";
  if (c.includes("new zealand") || c === "nz") return "New Zealand";
  if (c.includes("france")) return "France";
  if (c.includes("uae") || c.includes("dubai")) return "UAE";
  return raw.trim();
}

function parseSheetDate(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  // Matches DD/MM/YY or DD/MM/YYYY or DD-MM-YY
  const m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (!m) return null;
  const day = m[1].padStart(2, "0");
  const month = m[2].padStart(2, "0");
  const year = m[3].length === 2 ? `20${m[3]}` : m[3];
  const monthNum = Number(month);
  const dayNum = Number(day);
  if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) return null;
  return `${year}-${month}-${day}`;
}

function parsePhone(raw: string): {
  countryCode: string;
  number: string;
  normalized: string;
} {
  const digits = raw.replace(/\D/g, "");
  if (!digits) {
    return { countryCode: "+91", number: "", normalized: "" };
  }
  if (digits.length > 10 && digits.startsWith("91")) {
    const num = digits.slice(2);
    return { countryCode: "+91", number: num, normalized: `+91${num}` };
  }
  if (digits.length > 10 && digits.startsWith("44")) {
    const num = digits.slice(2);
    return { countryCode: "+44", number: num, normalized: `+44${num}` };
  }
  const num = digits.replace(/^0+/, "");
  return { countryCode: "+91", number: num, normalized: `+91${num}` };
}

async function main() {
  loadEnvLocal();
  const dryRun = process.argv.includes("--dry-run");

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error("Missing Firebase Admin credentials in .env.local");
    process.exit(1);
  }

  initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  const db = getFirestore();

  console.log("Fetching Google Sheet CSV...");
  const res = await fetch(SHEET_CSV_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch sheet: ${res.status}`);
  }
  const csvText = await res.text();
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    console.log("No data rows found.");
    process.exit(0);
  }

  const headers = rows[0];
  const dataRows = rows.slice(1);
  console.log("Headers:", headers);
  console.log("Total rows:", dataRows.length);

  // Load existing staff users
  const usersSnap = await db.collection("users").get();
  const users = usersSnap.docs.map((d) => ({
    uid: d.id,
    name: String(d.data().name ?? ""),
    role: String(d.data().role ?? "counselor"),
  }));
  const defaultAdmin = users.find((u) => u.role === "admin") ?? users[0];
  if (!defaultAdmin) {
    console.error("No staff user found in Firestore 'users' collection. Run create-admin first.");
    process.exit(1);
  }

  // Load existing phone numbers to avoid duplicates
  const existingSnap = await db.collection("students").get();
  const existingPhones = new Set<string>();
  existingSnap.docs.forEach((d) => {
    const p = String(d.data().phoneNormalized ?? "");
    if (p) existingPhones.add(p);
  });

  if (dryRun) {
    const statuses = new Set<string>();
    const countries = new Set<string>();
    const assignees = new Set<string>();
    dataRows.forEach((r) => {
      if (r[2]) statuses.add(r[2]);
      if (r[3]) countries.add(r[3]);
      if (r[6]) assignees.add(r[6]);
    });
    console.log("Distinct Lead Statuses:", [...statuses]);
    console.log("Distinct Enquiry For:", [...countries]);
    console.log("Distinct Assign To:", [...assignees]);
    console.log("Default Admin:", defaultAdmin);
    console.log("Existing students in DB:", existingPhones.size);
    process.exit(0);
  }

  let imported = 0;
  let skippedEmpty = 0;
  let skippedDuplicate = 0;
  const now = Timestamp.now();

  for (const r of dataRows) {
    const fullName = (r[0] ?? "").trim();
    const rawContact = (r[1] ?? "").trim();
    const rawStatus = (r[2] ?? "").trim();
    const rawCountry = (r[3] ?? "").trim();
    const rawReminder = (r[4] ?? "").trim();
    const rawNotes = (r[5] ?? "").trim();
    const rawAssignTo = (r[6] ?? "").trim();
    const rawQual = (r[7] ?? "").trim();
    const rawCourse = (r[8] ?? "").trim();

    if (!fullName && !rawContact) {
      skippedEmpty++;
      continue;
    }

    const phone = parsePhone(rawContact);
    if (phone.normalized && existingPhones.has(phone.normalized)) {
      skippedDuplicate++;
      continue;
    }
    if (phone.normalized) {
      existingPhones.add(phone.normalized);
    }

    // Match Assign To against existing users if possible
    const matchedUser = rawAssignTo
      ? users.find((u) =>
          u.name.toLowerCase().includes(rawAssignTo.toLowerCase())
        )
      : undefined;
    const assignee = matchedUser ?? defaultAdmin;

    const countryOfInterest = mapCountry(rawCountry);
    const status = mapStatus(rawStatus);
    const nextFollowUpDate = parseSheetDate(rawReminder);

    const combinedNotesParts: string[] = [];
    if (rawQual) combinedNotesParts.push(`Highest Qualification: ${rawQual}`);
    if (rawCountry && rawCountry.toLowerCase() === "scotland") {
      combinedNotesParts.push("Preference: Scotland (UK)");
    }
    if (rawNotes) combinedNotesParts.push(rawNotes);
    const notes = combinedNotesParts.join("\n");

    const studentRef = await db.collection("students").add({
      fullName: fullName || "Unnamed Lead",
      phoneCountryCode: phone.countryCode,
      phoneNumber: phone.number,
      phoneNormalized: phone.normalized,
      email: "",
      emailLower: "",
      countryOfInterest,
      course: rawCourse,
      university: "",
      intake: "Sep 2027",
      leadSource: "Other",
      assignedCounselorId: assignee.uid,
      assignedCounselorName: assignee.name,
      status,
      applicationDeadline: null,
      nextFollowUpDate,
      notes,
      createdById: defaultAdmin.uid,
      createdByName: defaultAdmin.name,
      createdAt: now,
      updatedAt: now,
    });

    if (rawNotes) {
      await studentRef.collection("followUps").add({
        date: now,
        note: rawNotes,
        type: "note",
        staffId: assignee.uid,
        staffName: assignee.name,
        nextFollowUpDate,
        createdAt: now,
      });
    }

    imported++;
  }

  console.log(
    `Import complete! Imported: ${imported}, Skipped (duplicate phone): ${skippedDuplicate}, Skipped (empty): ${skippedEmpty}`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Import failed:", err);
  process.exit(1);
});
