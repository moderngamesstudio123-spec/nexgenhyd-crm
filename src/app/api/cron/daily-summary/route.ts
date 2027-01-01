import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getAdminDb } from "@/lib/firebase/admin";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { serializeStudent, serializeUser } from "@/lib/firestore-helpers";
import { formatDateDDMMYYYY, getDateISTOffset, getTodayIST } from "@/lib/utils";
import type { Student } from "@/lib/types";

function renderSection(title: string, color: string, items: Student[], dateKey: "nextFollowUpDate" | "applicationDeadline", appUrl: string): string {
  if (items.length === 0) return "";
  const rows = items
    .map((s) => {
      const dateStr = formatDateDDMMYYYY(s[dateKey]);
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;font-weight:600;">
            <a href="${appUrl}/students/${s.id}" style="color:#0f766e;text-decoration:none;">${s.fullName}</a>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;">${s.countryOfInterest || "—"}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;">${s.status}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:600;">${dateStr}</td>
        </tr>`;
    })
    .join("");

  return `
    <div style="margin-top:20px;">
      <h3 style="margin:0 0 8px;font-size:15px;color:${color};">${title} (${items.length})</h3>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="text-align:left;padding:8px 12px;font-size:12px;color:#64748b;">Student</th>
            <th style="text-align:left;padding:8px 12px;font-size:12px;color:#64748b;">Country</th>
            <th style="text-align:left;padding:8px 12px;font-size:12px;color:#64748b;">Status</th>
            <th style="text-align:left;padding:8px 12px;font-size:12px;color:#64748b;">Date</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export async function GET(req: NextRequest) {
  // Verify Vercel Cron secret
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, skipped: true, reason: "Firebase Admin not configured" },
      { status: 200 }
    );
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.EMAIL_FROM ?? "NexGen CRM <onboarding@resend.dev>";
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");

  const db = getAdminDb();
  const [usersSnap, studentsSnap] = await Promise.all([
    db.collection("users").where("active", "==", true).get(),
    db.collection("students").get(),
  ]);

  const users = usersSnap.docs.map((d) => serializeUser(d.id, d.data()));
  const allStudents = studentsSnap.docs.map((d) =>
    serializeStudent(d.id, d.data())
  );

  const today = getTodayIST();
  const in7 = getDateISTOffset(7);
  const formattedToday = formatDateDDMMYYYY(today);

  const isClosed = (s: Student) =>
    s.status === "Closed" ||
    s.status === "Not Interested" ||
    s.status === "Visa Approved" ||
    s.status === "Visa Rejected";

  if (!resendApiKey) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "RESEND_API_KEY not configured",
      dateIST: formattedToday,
      activeRecipients: users.length,
    });
  }

  const resend = new Resend(resendApiKey);
  let sentCount = 0;
  const errors: string[] = [];

  for (const staff of users) {
    const scoped =
      staff.role === "admin"
        ? allStudents
        : allStudents.filter((s) => s.assignedCounselorId === staff.uid);

    const openStudents = scoped.filter((s) => !isClosed(s));
    const overdue = openStudents.filter(
      (s) => s.nextFollowUpDate && s.nextFollowUpDate < today
    );
    const dueToday = openStudents.filter((s) => s.nextFollowUpDate === today);
    const deadlines = openStudents.filter(
      (s) =>
        s.applicationDeadline &&
        s.applicationDeadline >= today &&
        s.applicationDeadline <= in7
    );

    if (overdue.length === 0 && dueToday.length === 0 && deadlines.length === 0) {
      continue;
    }

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;color:#0f172a;">
        <div style="background:#059669;color:#ffffff;padding:18px 20px;border-radius:12px;">
          <h2 style="margin:0;font-size:18px;">NexGen Education &amp; Migration Consultant</h2>
          <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">Daily Follow-up &amp; Deadline Summary · ${formattedToday} (IST)</p>
        </div>
        <p style="font-size:14px;margin-top:18px;">Hello <strong>${staff.name}</strong>,</p>
        <p style="font-size:14px;color:#475569;">Here is your daily summary of student follow-ups and upcoming application deadlines:</p>
        ${renderSection("Overdue Follow-ups", "#dc2626", overdue, "nextFollowUpDate", appUrl)}
        ${renderSection("Today's Follow-ups", "#d97706", dueToday, "nextFollowUpDate", appUrl)}
        ${renderSection("Deadlines in Next 7 Days", "#2563eb", deadlines, "applicationDeadline", appUrl)}
        <div style="margin-top:24px;">
          <a href="${appUrl}/reminders" style="display:inline-block;background:#059669;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Open Reminders in CRM</a>
        </div>
        <p style="margin-top:24px;font-size:12px;color:#94a3b8;">Sent automatically at 9:00 AM IST by NexGen CRM.</p>
      </div>`;

    try {
      await resend.emails.send({
        from: fromEmail,
        to: staff.email,
        subject: `NexGen Daily Summary (${formattedToday}): ${overdue.length} Overdue · ${dueToday.length} Today · ${deadlines.length} Deadlines`,
        html,
      });
      sentCount += 1;
    } catch (err) {
      console.error(`Failed to send email to ${staff.email}:`, err);
      errors.push(staff.email);
    }
  }

  return NextResponse.json({
    ok: true,
    dateIST: formattedToday,
    sentCount,
    errorCount: errors.length,
  });
}
