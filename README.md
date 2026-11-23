# Online Exam Portal & Evaluation System (অনলাইন পরীক্ষা পোর্টাল)

A comprehensive, production-ready online examination website built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Prisma ORM with SQLite**.

---

## 🌟 Key Features

### 1. Dual Role Authentication
- **Admin / Teacher**:
  - Secure credential authentication.
  - Create, view, edit, and delete exams.
  - Upload question papers in **PDF** or **Word (.docx)**.
  - Dynamic `+/-` controls for number of MCQs and Creative Questions (CQ).
  - Configurable options per MCQ (2 to 6 options: A, B, C, D, E, F), adjustable globally and per question.
  - Answer-key matrix with optional explanation/solution text box per question (supports English & বাংলা).
  - Draft or Publish state management (editing after publishing is fully supported).
  - Submission dashboard with sorting and **Export to CSV**.
  - CQ grading interface: view uploaded files (in-browser image zoom modal, embedded PDF viewer, Word preview/download), enter marks and teacher feedback.
- **Student**:
  - Register new account or sign in.
  - View available published exams with completion status and scores.
  - Prevention against taking the same exam multiple times.

### 2. Authentic Split-Screen Exam Taking
- **Left Panel (Question Paper)**:
  - Renders uploaded **PDF** (via embedded browser viewer) or **Word .docx** (via Mammoth conversion to HTML).
  - Zoom controls: Zoom In (`+`), Zoom Out (`-`), and Reset (`100%`).
  - Seamless scrolling and reading.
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

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v18+ recommended, tested on Node v20/v24)
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database & Seed Demo Data
```bash
npx prisma db push
npm run seed
```

### 3. Start the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 🔑 Default Credentials

| Role | Username | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Admin (Teacher)** | `admin` | `admin123` | Full administrative & grading access |
| **Student** | `student` | `student123` | Pre-registered demo student |

> One-click demo login buttons are also provided on the sign-in page for instant testing.

---

## 🧪 Running Unit Tests

Unit tests verify the MCQ scoring function according to the negative marking formula:
```bash
npm test
```
