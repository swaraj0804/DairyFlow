# DairyFlow

**An offline-first, full-stack dairy farm management Progressive Web App (PWA) for tracking daily customer milk deliveries, milk inward collections, operating expenses, and monthly billing reports.**

[![React](https://img.shields.io/badge/React-19-14452F?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-14452F?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-22A861?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-22A861?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-5-1F2937?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-1F2937?style=flat-square&logo=postgresql&logoColor=white)](https://orm.drizzle.team/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F5B73B?style=flat-square)](LICENSE)

> **Live Demo:** `[https://dairy--flow.vercel.app/]`

---

## Overview

**DairyFlow** replaces paper ledgers and spreadsheets with a fast, touch-friendly mobile workspace built specifically for daily dairy farm operations. Designed around an **Organic Bento** visual language—warm sunlit surfaces, high-contrast forest green focal cards, tabular Indian Rupee (`₹`) formatting (`en-IN`), and `44 × 44px` minimum touch targets—it stays legible outdoors and responsive on every screen from `320px` smartphones to wide desktop monitors.

Built **local-first** with IndexedDB (Dexie) and backed by Express + PostgreSQL (Neon), DairyFlow works seamlessly with spotty rural connectivity and automatically synchronizes queued changes to the cloud when a connection returns.

---

## Key Features

### 1. Home Dashboard
- **Live Daily KPIs**: Animated count-up metrics for today's milk collection, confirmed delivery revenue, operating expenses, and net balance.
- **Smart Shift Reminders**: Contextual Morning and Evening shift reminder banner with one-tap navigation straight into Milk Inward logging.
- **Instant Quick Navigation**: Thumb-zone floating bottom navigation (`Home`, `Reports`, `Settings`) and bento shortcut tiles.

### 2. Milk Intake Attendance (Daily Finance)
- **Morning & Evening Shift Sorting**: Built-in **All / Morning / Evening** segmented filter. In **All** mode, customers are organized into labelled **Morning shift** and **Evening shift** sections sorted alphabetically by name.
- **Scope-Aware Select All**: One-tap **Select all / Unselect all** toggle confirms or clears only the customers currently displayed in the active shift filter without affecting hidden shifts.
- **Tactile Quantity Stepper**: `− / +` `0.5 L` stepper with long-press repeat and live row-total calculation.
- **Manual Save Sheet & Unsaved-Changes Guard**: Edits live in an instant zero-latency local draft until you tap **Save sheet**, which commits the full day's entries to IndexedDB and PostgreSQL with a confirmation summary toast. Leaving the page or switching dates with unsaved edits prompts to **Save sheet & continue** or **Discard changes**.
- **Customer Management**: Add, edit, and delete recurring customer profiles (cow/buffalo milk type, default litres, ₹/L rate, and delivery shift).

### 3. Milk Inward & AI Receipt Scanning
- **Shift Collection Logging**: Record Morning and Evening milk collections with **Litres**, **Temperature (°C)**, **Fat (%)**, **SNF**, **Rate per litre (₹)** (auto-calculated from Fat & SNF or entered manually), and a live **Total amount** display right beside Rate per litre.
- **AI Receipt OCR Auto-Fill**: Capture or upload a dairy collection receipt photo to automatically extract quantity, Fat %, SNF, and computed rate via server-side Gemini Vision (`/api/scan-receipt`).
- **Duplicate Shift Protection & Historical Logs**: Prevents accidental double entries for the same date and shift, and includes a dedicated History view with date-range filters, inline edit/delete, and PDF/Excel exports.

### 4. Farm Expenses
- **Categorized Cost Tracking**: Log farm expenditures across `Feed`, `Veterinary`, `Labor`, `Utilities`, `Equipment`, and `Other`.
- **Flexible Filtering & Exports**: Filter by day, week, month, or year, edit or delete entries, and download PDF or Excel reports.

### 5. Reports & Monthly Customer Data Sheet
- **Farm P&L Analytics**: Unified financial overview comparing milk revenue, operating expenses, and net profit against the previous period (adapts into a 2-column grid on desktop).
- **Monthly Customer Billing Sheet**: Per-customer monthly breakdown with daily delivery columns, total litres, unit price, total `₹` bill, and a top-5 customer revenue share bar.
- **One-Tap Exports**: Generate formatted **PDF** statements (`jsPDF` + `AutoTable`) and **Excel (`.xlsx`)** workbooks (`SheetJS`) on demand (lazy-loaded to keep initial page load fast).

### 6. Offline-First PWA, Sync & Shift Reminders
- **Installable PWA**: Configured with `vite-plugin-pwa`, safe-area mobile viewport support (`viewport-fit=cover`), and offline asset caching.
- **Background Sync Queue**: All creates, updates, and deletes persist immediately to local IndexedDB and enqueue automatically when offline, flushing to the server as soon as connectivity resumes.
- **Customizable Shift Alerts**: Configurable Morning/Evening browser notifications with smart shift suppression (skips alerts if the shift is already logged) and optional audio chime.

### 7. Authentication & Account Security
- **Email/Password & Demo Farm Mode**: Sign up, log in, or explore instantly with the pre-seeded Demo Farm account.
- **Multi-Account Data Isolation**: JWT + `bcryptjs` authentication, in-app password updates, and automatic local IndexedDB + state cleanup on sign-out.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Core** | React 19, TypeScript 5.8, Vite 6 |
| **Styling & Typography** | Tailwind CSS 4 (`@tailwindcss/vite`), Fraunces & Plus Jakarta Sans, Organic Bento design tokens |
| **Motion & Interactions** | Motion (`motion/react`), `@formkit/auto-animate`, Lucide React icons |
| **Offline Storage & PWA** | Dexie (IndexedDB), `vite-plugin-pwa`, custom outbox `SyncManager` |
| **Exports & Utilities** | `jsPDF` + `jspdf-autotable` (PDF), `xlsx` / SheetJS (Excel), `date-fns`, `clsx` + `tailwind-merge` |
| **Backend & Runtime** | Express 5, TypeScript (`tsx` in dev, `esbuild` bundle in prod), Vercel serverless adapter |
| **Database & Auth** | PostgreSQL (Neon), Drizzle ORM (`drizzle-orm` + `pg`), `jsonwebtoken`, `bcryptjs`, Zod |
| **AI Receipt OCR** | `@google/genai` (server-side `/api/scan-receipt` proxy) |

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       DairyFlow Client (React 19 PWA)                   │
│  Home · Attendance (Morning/Evening) · Milk Inward · Expenses · Reports │
│  • Route-level React.lazy() + requestIdleCallback prefetching           │
│  • On-demand PDF (jsPDF) & Excel (SheetJS) export chunks                │
└───────────────────┬─────────────────────────────────┬───────────────────┘
                    │ immediate local reads/writes    │ parallel REST calls
                    ▼                                 │
┌───────────────────────────────────────┐             │
│     Dexie (IndexedDB Local Store)     │             │
│  • Local tables (customers, finance,  │             │
│    milkInward, expenses)              │             │
│  • Pending Sync Outbox Queue          │             │
└───────────────────┬───────────────────┘             │
                    │ background flush when online    │
                    ▼                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             Express 5 REST API (Node Server & Vercel Function)          │
│  • Auth: /api/auth/login, /signup, /demo, /password, /logout            │
│  • Data: /api/user/profile, /api/customers, /api/daily-finance/bulk,    │
│          /api/milk-inward, /api/expenses, /api/health                   │
└───────────────────┬─────────────────────────────────┬───────────────────┘
                    │ Drizzle ORM (pg pool)           │ @google/genai
                    ▼                                 ▼
┌───────────────────────────────────────┐ ┌───────────────────────────────┐
│       PostgreSQL / Neon Database      │ │    Gemini Vision OCR API      │
│  Multi-user farm & billing records    │ │  POST /api/scan-receipt       │
└───────────────────────────────────────┘ └───────────────────────────────┘
```

### Key Architectural Highlights

- **Local-First Boot & Parallel Sync**: When a cached session exists, DairyFlow hydrates UI state immediately from IndexedDB (`0ms` perceived boot) and refreshes all 5 data collections in parallel via `Promise.all` in the background.
- **Optimized Bundle Splitting**: Heavy export libraries (`xlsx`, `jspdf`, `html2canvas`) load strictly when the user clicks export, while secondary routes are code-split via `React.lazy()` and prefetched during browser idle time (`requestIdleCallback`) for lag-free navigation.
- **Dual Deployment Architecture**: Runs as a unified Express + Vite dev/production Node server (`server.ts`) and also exports a serverless Express handler for zero-config Vercel deployments (`api/` + `vercel.json`).
- **Reduced Motion & Accessibility**: Respects `prefers-reduced-motion` across springs, count-up numbers, and list animations; uses semantic roles, ARIA labels, and `ErrorBoundary` fallback recovery.

---

## Quick Start

### Prerequisites
- Node.js 20+
- A PostgreSQL database (e.g., [Neon](https://neon.tech/))

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g., Neon pooled URL with `?sslmode=require`) |
| `JWT_SECRET` | Yes | Secret key used to sign and verify user JWT tokens |
| `GEMINI_API_KEY` | Optional | Enables AI milk receipt photo scanning (`/api/scan-receipt`) |
| `APP_URL` | Optional | Public URL where the app is hosted |

### 3. Push Database Schema & Start Dev Server
```bash
npm run db:push
npm run dev
```

The application starts on `http://localhost:3000`.

### Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Starts the Express API and Vite dev server on port `3000` |
| `npm run build` | Builds the Vite client bundle and compiles the Node server (`dist/server.cjs`) |
| `npm run start` | Runs the production Node server |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run db:push` | Pushes the Drizzle ORM schema to PostgreSQL |
| `npm run db:studio` | Opens Drizzle Studio to inspect database tables |

---

## Author

**[Swaraj Jagatp]**
- GitHub: `[@your-username](https://github.com/your-username)`
- Live App: `[https://dairy--flow.vercel.app/](https://dairy--flow.vercel.app/)`
- Contact: `[jagtapswaraj213@gmail.com]`
