# NexGen Education and Migration Consultant — CRM

A simple, mobile-friendly web CRM built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Firebase Auth**, and **Cloud Firestore**. Designed for non-technical education & migration counselors to add student leads daily, log follow-up notes, send quick WhatsApp updates, share daily work reports, and never miss an application deadline.

---

## Features

- **Secure Login (No Public Signup):** Email & password login with show/hide password and "Forgot password". Only Admins can create staff accounts.
- **Role-Based Access Control:**
  - **Admin:** Sees all students, manages staff, reassigns students, deletes records, and exports CSV.
  - **Counselor:** Adds students and views/edits **only** students assigned to them (enforced on the server, in API routes, and in `firestore.rules`).
- **Dashboard:** Total students, new today, overdue follow-ups, today's follow-ups, deadlines in next 14 days, status breakdown, and an Upcoming Deadlines panel (`Today`, `Tomorrow`, `7 Days`, `14 Days`).
- **Students Table:** Search, filters (status, country, intake, counselor), sorting, pagination, inline reassignment (Admin), CSV export (Admin), and delete confirmation.
- **Add / Edit Student:** Clean form with automatic **duplicate phone or email warning**.
- **Student Profile & File Notes:** Follow-up history timeline, "Add Follow-up" button, and one-click **Call** and **WhatsApp** buttons.
- **Reminders:** Tabs for Overdue, Today, Next 7 Days, and Upcoming Deadlines with **Mark Done** and **Reschedule** actions + top notification bell.
- **Daily Work Report:** Shows today's new leads & completed follow-ups with a **"Send on WhatsApp"** button.
- **Daily 9:00 AM IST Email Summary:** Automated email to each active staff member via Vercel Cron (`vercel.json`) and Resend.

---

## 1. Firebase Setup (Step by Step)

1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Add project** (e.g., `nexgen-crm`).
2. **Enable Email/Password Authentication:**
   - Open **Build → Authentication → Get started**.
   - Click **Sign-in method → Email/Password → Enable → Save**.
3. **Create Cloud Firestore Database:**
   - Open **Build → Firestore Database → Create database**.
   - Choose **Start in production mode** and select the region closest to India (e.g., `asia-south1` Mumbai).
4. **Apply Security Rules:**
   - In Firestore, open the **Rules** tab.
   - Copy everything from `firestore.rules` in this project, paste it into the editor, and click **Publish**.
5. **Get Web App Keys (Client SDK):**
   - Go to **Project Settings (gear icon) → General → Your apps → Web (`</>`)**.
   - Register the app and copy `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId`.
6. **Get Service Account Key (Admin SDK):**
   - Go to **Project Settings → Service accounts → Generate new private key**.
   - Open the downloaded JSON file and copy `project_id`, `client_email`, and `private_key`.

---

## 2. Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in the values in `.env.local`:

| Variable | Where to get it |
| :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally, or your Vercel URL in production |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase Web App config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Web App config |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase Web App config |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase Web App config |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase Web App config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase Web App config |
| `FIREBASE_ADMIN_PROJECT_ID` | Service Account JSON (`project_id`) |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Service Account JSON (`client_email`) |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Service Account JSON (`private_key`, keep `\n` inside quotes) |
| `CRON_SECRET` | Any random secret string (protects the daily email endpoint) |
| `RESEND_API_KEY` | API key from [resend.com](https://resend.com) for 9 AM IST emails |
| `EMAIL_FROM` | Verified sender email, e.g. `NexGen CRM <reminders@yourdomain.com>` |

---

## 3. Create the First Admin Account

Before anyone can log in, create your first Admin account using the included script:

```bash
npm install
npm run create-admin -- "Majid Ali" "admin@nexgen.com" "YourStrongPassword123!"
```

Now start the app locally:

```bash
npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login) and sign in with the Admin email and password. From the **Staff** page inside the CRM, you can create Counselor accounts in seconds.

---

## 4. Deploy to Vercel

1. Push this repository to GitHub (make sure `.env.local` is **not** committed — it is already in `.gitignore`).
2. Go to [vercel.com](https://vercel.com), click **Add New → Project**, and import your repository.
3. Under **Environment Variables**, add all the variables from `.env.example` (set `NEXT_PUBLIC_APP_URL` to your `https://your-app.vercel.app` URL).
4. Click **Deploy**.
5. **Daily 9:00 AM IST Email Summary:** `vercel.json` is pre-configured with `"schedule": "30 3 * * *"` (03:30 UTC = 09:00 AM IST) calling `/api/cron/daily-summary`. Vercel automatically sends the `CRON_SECRET` authorization header on Pro/Hobby cron runs.
