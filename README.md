# SYRA SOLUTIONS — Enterprise Merit & Recognition Portal

A full-stack employee merit, task delivery, and recognition portal built for **SYRA SOLUTIONS** using React, TypeScript, TanStack Start/Router, Tailwind CSS, and Vite.

## Description

SYRA SOLUTIONS connects daily engineering work, sprint task deliverables, and architectural problem statements with verified merit points, live rankings, and real partner rewards. Administrators can assign work, approve new staff registrations directly via email, review GitHub deliverables, issue monthly winner redeem codes, and manage corporate perks.

## Features

- **Role-Based Portals (Staff & Admin):** Separate dashboards and workflows for Administrators and Engineering Staff.
- **Email OTP & Admin Approval Auth:**
  - **Staff Sign-Up Flow:** 6-digit email OTP verification followed by an Admin email approval step (**Yes / No**) before account activation.
  - **Smart Login Verification:** Staff verify OTP once per day; Admin verifies OTP on every login.
  - **Cross-Device Password Reset:** Secure 30-minute single-use reset links with LAN/host fallback.
- **Tasks & Problem Statements with GitHub Submissions:**
  - Admins create, assign, edit deadlines, and evaluate completed tasks (with automatic `+10` on-time bonus or `-10` late penalty) and problem statements.
  - Assigned staff submit a verified **GitHub link** (`github.com` validation) and **project description** for review.
- **Work Hours & Attendance Tracking:** Live Clock In / Clock Out timer, daily/weekly hour logs, bar charts, and Admin team attendance monitoring.
- **Leaderboard & Star Performers:** Real-time team standings across categories and annual Star Performers Hall of Fame.
- **Rewards Catalog & Partner Redemption:**
  - Curated corporate perks across Dining, Vouchers, Gadgets, Wellness, Swag, Experience, Perk, and Learning.
  - **Performer of the Month** exclusive claiming protected by Admin-issued Redeem Codes and direct links to partner apps (e.g., Swiggy, Amazon, Flipkart, Zomato, BookMyShow, Udemy, Cult.fit).
  - Admin catalog controls (add/edit/delete perks, stock steppers, estimated `₹` tracking, claim fulfillment toggle, and Winner Redeem Code delivery).
- **Skill Directory:** Organization-wide searchable directory of staff skills and certifications.

## Technologies Used

- **Frontend:** React 19, TypeScript, TanStack Router & TanStack Start, Tailwind CSS v4, Radix UI, Lucide React, Recharts, Sonner
- **Build & Dev Server:** Vite 8, Vite API middleware, Nitro
- **Email & Auth Utilities:** Nodemailer (SMTP) / Resend API support, Web Crypto / SHA-256 fallback
- **Testing & Linting:** Vitest, Testing Library, ESLint, Prettier

## Installation and Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/praneet464/Syra_.git
   cd Syra_
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your credentials (do not commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Update the values in `.env`:
   - `ADMIN_EMAIL` & `ADMIN_PASSWORD` — Administrator login credentials
   - `APP_URL` — Base URL (defaults to `http://localhost:8080`)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` — SMTP settings for OTP, admin approval, and password reset emails

## How to Run the Project

- **Start the development server:**
  ```bash
  npm run dev
  ```
  The app runs at `http://localhost:8080/`.

- **Type-check:**
  ```bash
  npx tsc --noEmit
  ```

- **Build for production:**
  ```bash
  npm run build
  ```

- **Run tests:**
  ```bash
  npm test
  ```
