# Free 24/7 Cloud Deployment Guide (Vercel + Neon + cron-job.org)

Run **Trime** online 24/7 with free phone push notifications even when your PC is turned off ($0/month, no credit card required).

## 1. Create a Free PostgreSQL Database (Neon)
1. Sign up free at https://neon.tech (GitHub sign-in works in 1 click).
2. Create a project named `Trime` and copy the **Connection string** (`postgresql://...`).

## 2. Deploy to Vercel (Free Hobby Tier)
1. Go to https://vercel.com/new and import your GitHub repository (`Izuan-23/Trime`).
2. Add these **Environment Variables**:
   - `DATABASE_URL` — your Neon PostgreSQL connection string
   - `NEXTAUTH_SECRET` — any long random string
   - `NEXTAUTH_URL` — `https://<your-vercel-project>.vercel.app`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` — your public VAPID key
   - `VAPID_PRIVATE_KEY` — your private VAPID key
   - `VAPID_SUBJECT` — `mailto:notifications@trime.app`
   - `CRON_SECRET` — any random password (e.g., `trime-cron-2026-secret`)
3. Click **Deploy**. Vercel automatically creates the PostgreSQL tables and seeds starter templates & demo accounts on the first deploy (and preserves all your data on every future deploy).

## 3. Enable 1-Minute 24/7 Phone Reminders (cron-job.org — Free)
1. Sign up free at https://cron-job.org.
2. Create a new cron job:
   - **URL:** `https://<your-vercel-project>.vercel.app/api/cron/reminders?secret=<YOUR_CRON_SECRET>`
   - **Schedule:** Every **1 minute** (`* * * * *`)
3. Save & enable. Your phone will now receive Trime reminder popups 24/7 even when your PC is turned off.

## 4. Install on Your Phone
1. Open `https://<your-vercel-project>.vercel.app` on your phone.
2. Install to Home Screen (**Android Chrome:** `Install app` / **iPhone Safari:** `Share → Add to Home Screen`, then open from the Home Screen icon).
3. Tap **Enable Notifications → Allow**, then tap the **Bell icon → Test Push** to confirm instant phone popups.
