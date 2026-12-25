# TripKhata — Full-Stack Group Travel Expense & Settlement Ledger

TripKhata is a full-stack group travel expense splitting & settlement app organized into **`frontend/`** (React 19 + TypeScript + Vite + Tailwind CSS + PWA + Capacitor Android) and **`backend/`** (Node.js + Express + TypeScript + Prisma ORM).

## Folder Structure

- **`frontend/`** — React + TypeScript + Vite PWA & Capacitor Android app (works both synced to the backend and in offline/local mode)
  - `frontend/android/` — Native Android project generated via Capacitor (`com.tripkhata.app`)
- **`backend/`** — Production-ready Node.js + Express + TypeScript + Prisma API server
  - `src/routes/` — `auth`, `trips`, `expenses`, `payments`, `settlement`
  - `src/core/settle.ts` — Authoritative server-side integer-paise balance & debt simplification engine
  - `prisma/schema.prisma` — Zero-setup local SQLite schema (`dev.db`)
  - `prisma/schema.postgres.prisma` — Production PostgreSQL schema (for free Neon / Supabase / Render Postgres)
- **`.github/workflows/build-android-apk.yml`** — Free GitHub Actions workflow that builds a downloadable Android `.apk`
- **`scripts/dev.mjs`** — Runs both frontend and backend concurrently

---

## Run Locally (100% Free, Zero External DB Setup)

### 1. Setup Backend Database (first time)
```powershell
cd d:\TripKhata\backend
npx prisma generate
npx prisma db push
npm run db:seed
```
This creates `backend/prisma/dev.db` and seeds a demo account:
- **Email:** `rohit@tripkhata.app`
- **Password:** `tripkhata123`

### 2. Run Both Frontend & Backend Together
From `d:\TripKhata`:
```powershell
npm run dev
```
- **Frontend:** `http://localhost:5173` (Vite proxies `/api/*` to `http://localhost:4000`)
- **Backend API:** `http://localhost:4000/api/health`

---

## Build Standalone Phone App (Android `.apk`, \$0)

### Option A — Build `.apk` for Free via GitHub Actions (No Android Studio Needed)
1. Push this repository to GitHub (public or private).
2. Open the **Actions** tab → **Build Standalone Android APK** → **Run workflow** (optionally pass your deployed backend URL as `api_url`).
3. Download the **`TripKhata-Android-APK`** zip artifact containing `app-debug.apk` and install it directly on your Android phone.

### Option B — Build `.apk` Locally with Android Studio
1. Sync the latest web build into the Android project:
   ```powershell
   cd d:\TripKhata\frontend
   npm run cap:sync
   npm run cap:open
   ```
2. In Android Studio, click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

## Run Tests & Production Builds

From `d:\TripKhata`:
```powershell
npm run test     # Runs backend API integration tests + frontend unit tests
npm run build    # Type-checks and builds both backend and frontend
npm run lint     # Runs frontend oxlint
```

---

## Free-of-Cost Production Hosting (\$0/month)

1. **PostgreSQL Database (Free Tier):** Create a free database on **[Neon](https://neon.tech)** or **[Supabase](https://supabase.com)** and copy its `DATABASE_URL`.
2. **Backend API (Free Tier):** Deploy `backend/` on **[Render](https://render.com)** (using `render.yaml`) with `DATABASE_URL`, `CORS_ORIGIN`, `COOKIE_SECURE=true`, and generated `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`.
3. **Frontend Web/PWA (Free Tier):** Deploy `frontend/` on **[Vercel](https://vercel.com)**, **[Netlify](https://www.netlify.com)**, or **[Cloudflare Pages](https://pages.cloudflare.com)** with `VITE_API_URL=https://<your-backend-domain>/api`.
