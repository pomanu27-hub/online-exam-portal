# Online Exam Portal & Evaluation System (অনলাইন পরীক্ষা পোর্টাল)

A comprehensive, production-ready online examination website built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM (PostgreSQL / Supabase)**, and **Supabase Storage**.

---

## 🌟 Key Features

### 1. Three-Role Teacher-Based Classroom System
- **Platform Admin (`ADMIN`)**:
  - Full platform overview (`/admin`): manage all user accounts (`/admin/users` — search, filter by role/status, suspend or reactivate teachers and students), browse all classrooms (`/admin/classrooms`), and oversee all examinations (`/admin/exams`).
- **Teacher (`TEACHER`)**:
  - Dedicated Teacher Registration (`/register/teacher`) with institution & phone details and independent login.
  - **Teacher Classrooms Dashboard** (`/teacher/classrooms`): Create unlimited classrooms (e.g., `HSC Physics 2027`, `HSC Mathematics 2027`) with optional cover banner upload, grade, institution, and joining controls.
  - **Homepage Banner Management** (`/teacher/banners`): Manage the live 32-university 3D engineering homepage slideshow — upload desktop & mobile campus images to Supabase Storage (`homepage-banners`), select from the verified 32-university media archive, reorder via drag & drop, enable/disable slides, preview desktop/mobile viewports, set slide duration, and publish immediately without redeploying (enforced with Supabase PostgreSQL RLS via `prisma/homepage-banners-rls.sql`).
  - **Classroom Workspace** (`/teacher/classrooms/[id]`): 5 dedicated tabs — **Stream / Announcements** (post classroom notices), **Students** (approve/reject pending requests, search roster, view student profiles & exam history, remove members), **Examinations** (create/edit/publish/unpublish exams inside the classroom, schedule availability dates, grade CQ answers, export CSV), **Results** (classroom-wide score table), and **Classroom Settings** (enable/disable joining, toggle teacher approval requirement, regenerate joining code, revoke & regenerate invitation link).
  - Create & Edit Exams (`/teacher/exams/create`): Upload **PDF** or **Word (.docx)** question papers, `+/-` dynamic MCQ & CQ builders, configurable 2–6 options per MCQ, answer keys + bilingual explanations, Draft/Publish & post-publish edits.
- **Student (`STUDENT`)**:
  - Register (`/register`) or sign in (`/login`).
  - **Student Dashboard** (`/student/exams`): **Join Classroom** by joining code (e.g. `PHY-2027`) or invitation URL (`/join/[codeOrToken]`), browse **My Classrooms**, **Available Examinations**, **Upcoming Examinations**, and **Completed Examinations & Results**.
  - Join multiple classrooms across different teachers with a single student account; duplicate memberships are prevented and unauthorized cross-classroom exam URLs are blocked server-side.
  - **Dedicated Classroom View** (`/student/classrooms/[id]`): Read teacher announcements and access classroom examinations & results.

### 2. Authentic Split-Screen Exam Taking
- **Left Panel (Question Paper)**:
  - Renders uploaded **PDF** (via `pdf.js` canvas viewer with fallback to embedded viewer) or **Word .docx** (via Mammoth conversion to HTML).
  - Zoom controls: Zoom In (`+`), Zoom Out (`-`), and Reset (`100%`).
  - Page navigation (`Previous` / `Next` / jump to page) and smooth scrolling.
- **Right Panel (Answer Sheet & CQ Uploads)**:
  - **Draggable Resizer**: adjust split ratio smoothly between question paper and answer sheet.
  - **Responsive Mobile Switcher**: tabbed toggle between Question Paper and Answer Sheet on mobile devices.
  - **Section Tabs**: MCQ Section and CQ Section.
  - **MCQ Answer Sheet**:
    - Interactive bubbles (A, B, C, D...) with single-click selection.
    - Clear answer button & change answer anytime.
    - "Mark for Review" toggle.
    - **Question Palette**: color-coded overview of Answered (Green), Marked for Review (Yellow), and Unanswered (Gray) with click-to-jump navigation.
  - **CQ Section**:
    - Supports uploading files of **ANY type** (PDF, PNG, JPG/JPEG, Word, and others) with multiple files per question.
    - Drag & drop file upload zone with progress indicator.
    - Preview image thumbnails and remove files prior to submission.
  - **Enforced Server Timer**:
    - Synchronized countdown timer enforced on the server.
    - Visual indicators (turns amber under 5m, pulsing red under 1m).
    - Automatic submission when time expires.
  - **Autosave**:
    - Automatically saves answers to the database every 5 seconds so refreshes lose nothing.
  - **Leave Warning**:
    - Browser `beforeunload` warning prompts if the student attempts to close or reload during an exam.
  - **Confirmation Dialog**:
    - Detailed summary dialog (answered, unanswered, marked count) before final submission.

### 3. Instant Scoring & Solution Review
- **Instant MCQ Evaluation**:
  - Formula: `(Correct × Marks) - (Wrong × Negative Deductions); Skipped = 0; Final Score ≥ 0`.
  - Detailed score breakdown: Correct count, Wrong count, Skipped count, Negative deductions applied, and Final MCQ score.
- **Per-Question Review**:
  - Student's selected option vs Correct answer.
  - Green / Red / Gray highlight badges.
  - Detailed solution and explanation displayed for every question.
- **CQ Evaluation Status**:
  - Displays "Pending evaluation" until the teacher grades it.
  - Displays marks awarded and teacher feedback once graded.

---

## 🚀 Free Cloud Deployment Guide (Vercel + Supabase + GitHub)

### Target Stack & Private Storage Architecture
- **Hosting**: Vercel (Next.js App Router Serverless Functions via `vercel.json`)
- **Database**: Supabase PostgreSQL (`prisma/schema.prisma` configured with `DATABASE_URL` pooled & `DIRECT_URL` direct connection)
- **File Storage**: Supabase Storage with **private buckets** (`exam-papers` and `cq-submissions`)
  - Question papers, classroom banners, and student CQ uploads are never public.
  - Files up to **20 MB** upload directly to private buckets using server-issued **signed upload URLs** (avoiding Vercel's 4.5 MB API body limit).
  - Viewing or downloading files uses **time-limited signed URLs** generated only after server-side classroom, teacher ownership, or exam authorization passes.

---

### Step 1: Create Supabase Project & Private Buckets
1. Create a free project at [supabase.com](https://supabase.com).
2. In **Project Settings -> Database -> Connection string**, copy:
   - **Transaction pooler (`:6543`, `?pgbouncer=true`)** -> `DATABASE_URL`
   - **Session / Direct connection (`:5432`)** -> `DIRECT_URL`
3. In **Project Settings -> API**, copy:
   - **Project URL** -> `SUPABASE_URL`
   - **service_role secret** -> `SUPABASE_SERVICE_ROLE_KEY` (**never** prefix with `NEXT_PUBLIC_`)
4. In **Storage**, create two **private** buckets (`Public bucket` OFF):
   - `exam-papers`
   - `cq-submissions`
   *(The app/seed/migration script also initializes them automatically as `public: false` if missing.)*

---

### Step 2: Configure Environment Variables & Push Schema
Copy `.env.example` to `.env` locally (do **not** commit `.env` to GitHub):

```bash
cp .env.example .env
```

Fill in `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` (at least 32 chars, e.g. `openssl rand -base64 32`), `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`, then install dependencies and push the Prisma PostgreSQL schema:

```bash
npm install
npx prisma db push
```

### Step 3: Migrate Existing SQLite Data OR Seed Demo Data
- **If migrating existing local SQLite data (`prisma/dev.db` / `prisma/sqlite-backup.json`) without data loss**:
  ```bash
  npm run migrate:data
  ```
  This script upserts all existing users, classrooms, memberships, announcements, exams, MCQs, CQs, submissions, files, and evaluations into PostgreSQL in foreign-key order and uploads any local `public/uploads/` files into private Supabase buckets.
- **If starting fresh with demo data**:
  ```bash
  npm run seed
  ```

---

### Step 4: Deploy to Vercel from GitHub
1. Push the repository to GitHub (`.env*`, `prisma/dev.db*`, `prisma/sqlite-backup.json`, and `public/uploads/` are excluded in `.gitignore`).
2. Import the GitHub repository in [vercel.com](https://vercel.com).
3. In Vercel **Project Settings -> Environment Variables**, add:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `JWT_SECRET`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_PAPERS_BUCKET` (`exam-papers`)
   - `SUPABASE_SUBMISSIONS_BUCKET` (`cq-submissions`)
4. Vercel reads `vercel.json` automatically (`buildCommand: "prisma generate && next build"`, `maxDuration: 30`s, security headers). Deploy!

---

### Option B: Deploy to Render + Supabase (Free Plan via `render.yaml`)
1. Connect your GitHub repository in the [Render Dashboard](https://dashboard.render.com) -> **New + -> Blueprint** (`pomanu27-hub/online-exam-portal`).
2. Render reads `render.yaml`:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npx --no-install prisma db push --skip-generate && npm run start` (safely syncs schema without dropping data)
   - **Health Check Path**: `/api/health`
   - **JWT_SECRET**: Auto-generated securely by Render (`generateValue: true`).
3. Set the 3 unsynced secrets cleanly in Render Environment Variables from Supabase (`cijiacwmrmtxdcvnmbia`):
   - `DATABASE_URL`: Supabase **Transaction Pooler** (`aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true`)
   - `DIRECT_URL`: Supabase **Session Pooler** (`aws-0-<region>.pooler.supabase.com:5432/postgres` — IPv4-compatible on Render!)
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase `service_role` secret key (used server-side only for private buckets `exam-papers` and `cq-submissions`)
4. Deploy! Once live, verify `https://<your-service>.onrender.com/api/health`, then optionally run `npm run migrate:data` (to preserve local SQLite data) or `npm run seed` (for demo accounts/exam).

---

## 💻 Local Development

```bash
npm install
npx prisma generate
# Ensure .env points to your PostgreSQL (Supabase) database
npx prisma db push
npm run seed
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 🔑 Default Credentials & Demo Classrooms

| Role | Username / Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Platform Admin** | `admin` | `admin123` | Manage users (suspend/activate), classrooms & platform exams |
| **Teacher** | `teacher@examportal.local` (or `teacher`) | `teacher123` | Owns demo classrooms (`HSC Physics 2027`, `HSC Mathematics 2027`) & demo exam |
| **Student** | `student` | `student123` | Pre-enrolled in `HSC Physics 2027` (`PHY-2027`); can also join `MAT-2027` |

> Demo Classroom Join Codes: `PHY-2027` (HSC Physics 2027) and `MAT-2027` (HSC Mathematics 2027).  
> One-click demo login buttons for Platform Admin, Teacher, and Student are also provided on `/login`.

---

## 🧪 Running Automated Tests

- **Offline Unit & Storage Security Tests** (no DB required):
  ```bash
  npm run test:unit
  ```
- **Full Test Suite (including PostgreSQL API & Classroom integration tests)** (requires `DATABASE_URL` pointing to PostgreSQL):
  ```bash
  npm test
  ```
