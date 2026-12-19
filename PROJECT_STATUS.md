# Yakin Group — Project Status & Handoff

> এই ফাইল প্রতিটি কাজের শেষে আপডেট করতে হবে।  
> Last updated: 2026-12-19 (লোগো ও প্রিমিয়াম নকশা)

---

## Stack

| Layer | Tech |
|---|---|
| Mobile | Expo SDK 52 (React Native) — `apps/mobile/` |
| Admin UI | Next.js 15 App Router (Bengali) — `apps/admin/` |
| API | Fastify v4 + Zod + Prisma ORM — `apps/api/` |
| Database | PostgreSQL (embedded-postgres locally, Render DB in prod) |
| Auth | JWT access+refresh, bcrypt, TOTP 2FA |
| Monorepo | Turborepo + pnpm workspaces |
| Shared packages | `@yakin/types`, `@yakin/utils` |

---

## Local Setup

```bash
# Terminal 1 — DB (keep running)
pnpm db:start

# Terminal 2 — first time only
pnpm db:migrate && pnpm db:seed

# Terminal 3 — API (port 3001)
pnpm --filter @yakin/api dev

# Terminal 4 — Admin (port 3000)
pnpm --filter @yakin/admin dev
```

Admin login: `admin@yakingroup.com` / `Admin@12345`

---

## Deployment

- Platform: **Render.com**
- Config: `render.yaml` (root)
- Auto-deploy: ✅ চালু — `git push` করলেই Render নিজে deploy করবে
- Region: **Singapore** (২০২৬-১২-১৯ থেকে — আগে Oregon; region বদলানো যায় না, তাই নতুন service)
- API URL: `https://yakin-group-api.onrender.com` (আগে `yakin-api-owex`)
- Admin URL: **`https://yakin-group.onrender.com`** — Render **Static Site** (ফ্রি, ঘুমায় না, ঘণ্টার হিসাবে পড়ে না; ২০২৬-১২-১৯ থেকে, আগে web service `yakin-group-admin`)।
  `next.config`-এ `output: 'export'`; খুঁটিনাটির পাতা `/<বিভাগ>/detail/?id=…` (আগে `/<বিভাগ>/[id]` — static-এ চলে না)। নতুন খুঁটিনাটির পাতাও এভাবেই।
- API সারাক্ষণ জাগানো: UptimeRobot (ফ্রি) প্রতি ৫ মিনিটে `https://yakin-group-api.onrender.com/health` — মাসে ৭৪৪ ঘণ্টা, ফ্রি ৭৫০-এর ভেতরে। **আর কোনো ফ্রি web service চালু করবেন না** (ঘণ্টা ফুরোলে সব বন্ধ)।
- Database: **Neon** (Singapore) — `DATABASE_URL` Render dashboard-এ (render.yaml-এ `sync: false`), Neon-এর **pooling ছাড়া** ঠিকানা
  (Prisma migrate-এর জন্য)। Render-এর ফ্রি ডেটাবেস ৩০ দিনে মুছে যায় — আগেরটা (`yakin-db`) এভাবেই গেছে।
- Neon project: **yakin-group** (`small-moon-86308945`, org `org-winter-mountain-79006775`, branch `production`, Postgres 18) — `neon init` দিয়ে জোড়া, ID `.neon`-এ (git-এ নয়)।
  নিজের কম্পিউটারের `.env`-এ `DATABASE_URL` আগের মতো embedded Postgres; Neon-এর ঠিকানা `NEON_DATABASE_URL` (pooled) ও `NEON_DATABASE_URL_UNPOOLED` (Render-এ এটাই)।
  **সাবধান:** `neon env pull` বা `neon checkout` চালালে `.env`-এর `DATABASE_URL` Neon-এরটায় বদলে যায়।
- Claude Code-এ Neon plugin (`neon-postgres@neon`, user scope) — Neon skills ও MCP server (`https://mcp.neon.tech/mcp`, OAuth)।
- প্রথম admin-এর password: Render → yakin-group-api → Environment → `SEED_ADMIN_PASSWORD`
- মোবাইল app: `EXPO_PUBLIC_API_URL=https://yakin-group-api.onrender.com`

> **Note:** `render.yaml` পরিবর্তনের পর Render dashboard থেকে একবার Blueprint sync করতে হবে।

---

## ✅ সম্পন্ন কাজ

### Phase 1 — Foundation
- [x] Turborepo monorepo setup (pnpm workspaces)
- [x] `@yakin/types` shared TypeScript types
- [x] `@yakin/utils` shared utilities (formatTaka, formatDate, toBengaliNumber)
- [x] Prisma schema — সব model (User, Member, Investor, Employee, Business, Project, Property, Meeting, Document, Account, JournalEntry, etc.)
- [x] embedded-postgres local dev setup (`scripts/start-db.mjs`)
- [x] Database seed (`prisma/seed.ts`) — roles, accounts, admin user

### Phase 2 — API (Fastify)
- [x] JWT auth middleware (`preHandler`)
- [x] `POST /api/auth/login` — email+password, returns access+refresh token
- [x] `GET /api/dashboard/stats`
- [x] `GET/POST /api/members` — member CRUD
- [x] `GET/:id /api/members/:id`
- [x] `GET/PATCH /api/approvals`
- [x] `GET/POST /api/investors` — User+Investor transaction
- [x] `GET/:id /api/investors/:id`
- [x] `GET/POST /api/hr/employees` — User+Employee transaction
- [x] `GET/:id /api/hr/employees/:id`
- [x] `GET /api/hr/departments`
- [x] `GET /api/hr/designations`
- [x] `GET/POST /api/businesses`
- [x] `GET/:id /api/businesses/:id`
- [x] `GET /api/businesses/categories`
- [x] `GET/POST /api/projects`
- [x] `GET/:id /api/projects/:id`
- [x] `PATCH/:id /api/projects/:id`
- [x] `GET/POST /api/properties`
- [x] `GET/:id /api/properties/:id`
- [x] `GET/POST /api/meetings`
- [x] `GET/:id /api/meetings/:id`
- [x] `PATCH/:id/status /api/meetings/:id/status`
- [x] `GET/POST /api/documents`
- [x] `GET /api/documents/categories`
- [x] `DELETE/:id /api/documents/:id`
- [x] `GET /api/accounting/accounts`
- [x] `GET /api/accounting/trial-balance`
- [x] `GET/POST /api/accounting/journal-entries`
- [x] `GET /api/dashboard/monthly-financials`
- [x] `GET/PATCH /api/notifications`
- [x] `GET/PATCH /api/settings`

### Phase 3 — Admin UI (Next.js)
- [x] Layout — sidebar, top nav, Bengali font (Hind Siliguri)
- [x] `/dashboard` — KPI cards, monthly income/expense bar chart
- [x] `/members` — list, new form, detail page
- [x] `/approvals` — list with approve/reject
- [x] `/investors` — list, new form, detail page
- [x] `/hr` — list, new form, detail page
- [x] `/businesses` — list, new form, detail page (projects + employees)
- [x] `/projects` — list, new form, detail page (progress bar, tasks, milestones)
- [x] `/properties` — list, new form, detail page
- [x] `/meetings` — list, new form, detail page (status change modal)
- [x] `/documents` — list, new form, detail page (delete confirm)
- [x] `/accounting` — overview chart, chart of accounts table, journal entry form
- [x] `/notifications` — notification list
- [x] `/settings` — 4 tabs (general, security, notifications, roles)

### Phase 4 — DevOps
- [x] `render.yaml` — API + Admin + PostgreSQL on Render.com
- [x] Auto-deploy চালু (`autoDeploy: true`)

---

## ❌ বাকি কাজ

### High Priority

#### 1. API — Missing routes
- [x] `GET /api/documents/:id` — ✅ done
- [x] `PATCH /api/investors/:id` — ✅ done
- [x] `PATCH /api/hr/employees/:id` — ✅ done
- [x] `PATCH /api/businesses/:id` — ✅ done (includes status change)
- [x] `GET /api/accounting/profit-loss?from=&to=` ✅
- [x] `GET /api/accounting/balance-sheet` ✅
- [x] `GET/POST /api/hr/leave-types` ✅
- [x] `GET/POST /api/hr/leave-requests` + `PATCH /:id` ✅
- [x] `GET/POST /api/hr/payroll` + `/pay` + `/cancel` ✅
- [x] `GET /api/notifications/stream` — SSE real-time ✅
- [ ] `GET /api/accounting/journal-entries/:id` — single entry detail
- [x] `PATCH /api/members/:id` — member update route fixed ($transaction for user+member fields) ✅
- [x] `POST /api/projects/:id/tasks` + `PATCH /:id/tasks/:taskId` ✅
- [x] `POST /api/projects/:id/milestones` + `PATCH /:id/milestones/:milestoneId` ✅
- [x] `POST /api/properties/:id/transactions` ✅ (valuation_update also updates currentValue)

#### 2. Admin UI — Missing pages/features
- [x] `/investors/[id]` — field names fixed, edit modal added, bank info section ✅
- [x] `/hr/[id]` — field names fixed (user.*, attendance, emergencyPhone), edit modal + status change ✅
- [x] `/businesses/[id]` — status toggle + edit modal ✅
- [x] `/documents/[id]` — now uses GET /api/documents/:id directly ✅
- [x] `/accounting` — journal Post button added ✅
- [x] `/projects/[id]` — task add form (title/priority/dueDate), milestone add form, task status toggle ✅
- [x] `/properties/[id]` — "লেনদেন যোগ করুন" modal (type/amount/date/description) ✅
- [x] `/members/[id]` — edit modal (all user+member fields) ✅

#### 3. Mobile App (Expo)
- [ ] `apps/mobile/` — সব screen বাকি (শুধু boilerplate আছে)
- [ ] **`lucide-react-native` (ও `react-native-svg`) package.json-এ নেই** — কয়েকটা পর্দা এটা import করে, তাই app build হবে না; `pnpm --filter @yakin/mobile add lucide-react-native react-native-svg` (২০২৬-১২-১৯-এ ধরা পড়ল)
- [ ] Login screen
- [ ] Dashboard screen
- [ ] Member/Investor portal screens
- [ ] Push notifications

### Medium Priority

#### 4. Reports & Export
- [ ] PDF export — member list, investor statement, employee payslip
- [ ] Excel export — accounting ledger, trial balance
- [ ] Print-friendly views

#### 5. Advanced Accounting ✅
- [x] Ledger view per account (account-wise transaction history)
- [x] Profit & Loss statement page (with date range filter)
- [x] Balance Sheet page (assets / liabilities+equity)
- [ ] Cash Flow statement

#### 6. HR Module ✅
- [x] Monthly payroll processing (salary sheet — generate, pay, cancel)
- [x] Leave management (apply/approve/reject)
- [ ] Attendance bulk import

#### 7. Notifications ✅
- [ ] Email notifications (nodemailer/Resend) — infrastructure ready, needs SMTP config
- [x] Real-time notifications (SSE — /api/notifications/stream)

#### 8. Reports ✅
- [x] Member list — print + CSV export
- [x] Payroll sheet — print + CSV export (UTF-8 BOM for Excel)

---

## ডিজাইন ও লোগো (২০২৬-১২-১৯)

- **লোগো:** নীল ষড়ভুজ (আস্থা), সোনালি কিনারা, ভাঁজ-করা সোনালি "Y" (একতা ও উন্নতি), ওপরে চার কোণা তারা ("ইয়াকিন" = দৃঢ় বিশ্বাস)।
  - Admin-এ component: `apps/admin/src/components/brand/Logo.tsx` — `LogoMark` (শুধু চিহ্ন) ও `Logo` (চিহ্ন + YAKIN GROUP + বাংলা নাম; `tone` light/dark)
  - ফাইল: `apps/admin/public/brand/` (yakin-mark.svg/png, yakin-logo.png, yakin-logo-white.png), `icon.svg`, `icon-192/512.png`, `apple-touch-icon.png`
  - মোবাইল: `apps/mobile/assets/` — icon, adaptive-icon, splash, favicon, notification-icon, logo-mark (আগে ফোল্ডার খালি ছিল)
- **রং:** গাঢ় নীল `#0b2350`/`#0f2d5e`, সোনালি `#c99536`/`#e6bf6a`, সবুজ `#0d7c5f`; ইংরেজি নাম `Cinzel` ফন্টে (`font-brand`), বাংলা Hind Siliguri।
- **সব পাতায় একসাথে:** `globals.css`-এর "প্রিমিয়াম ছোঁয়া" অংশ — সাদা কার্ডে (`bg-white rounded-xl border`) নরম ছায়া, নীল বোতামে (`bg-[#0f2d5e]`) আভা, ছকের মাথা, লেখার ঘর, পপ-আপের ঝাপসা পেছন। নতুন পাতাতেও একই class দিলে একই চেহারা।
- **মেনু:** ভাগ করে (প্রধান · সদস্য ও বিনিয়োগ · ব্যবসা ও সম্পদ · অর্থ ও প্রশাসন · সিস্টেম), নিচে ব্যবহারকারীর নাম ও পদ (`GET /api/auth/me`), উপরের বারে পাতার নাম ও তারিখ।
- `GET /api/auth/me` আগে সবসময় 500 দিত (Prisma-তে `include` ও `select` একসাথে) — ঠিক করা, এখন `roleName` ও `permissions`-ও দেয়।

---

## গুরুত্বপূর্ণ নিয়ম (ভুলবেন না)

| বিষয় | নিয়ম |
|---|---|
| টাকা | সব amount **paisa** (integer) হিসেবে store — 1 BDT = 100 paisa |
| নতুন Investor তৈরি | User + Investor `$transaction` — আগে User, তারপর Investor (userId FK) |
| নতুন Employee তৈরি | User + Employee `$transaction` — আগে User, তারপর Employee (userId FK) |
| Soft delete | `deletedAt` field ব্যবহার — রেকর্ড delete নয়, hide |
| Business model | `investments` relation নেই — `projects` ও `employees` আছে |
| Employee relation | `attendance` (singular) — `attendances` নয় |
| Role names | `'member'`, `'investor'`, `'employee'`, `'admin'`, `'super_admin'` |
| Default password | নতুন investor/employee-এ password না দিলে `Yakin@2024` |
| Bengali UI | সব label ও message বাংলায়, font: Hind Siliguri |

---

## File Structure (মূল ফাইল)

```
apps/
  api/src/routes/          ← Fastify route files
  admin/src/app/(dashboard)/   ← Next.js page files
  mobile/                  ← Expo (খালি)
packages/
  types/src/index.ts       ← Shared TypeScript types
  utils/src/index.ts       ← formatTaka, formatDate, etc.
prisma/
  schema.prisma            ← Database schema
  seed.ts                  ← Seed data
render.yaml                ← Render.com deployment config
PROJECT_STATUS.md          ← এই ফাইল — আপডেট রাখুন
```

---

## Update Log

| তারিখ | কাজ |
|---|---|
| 2026-11-03 | Foundation, auth, all list pages, approval/notification/settings |
| 2026-11-03 | Members, investors, HR, businesses create+detail pages |
| 2026-11-04 | Projects, properties, meetings, documents CRUD pages + API |
| 2026-11-04 | Schema mismatch fix (businesses/investors/employees), journal entry form |
| 2026-11-04 | Auto-deploy চালু (render.yaml), PROJECT_STATUS.md তৈরি |
| 2026-11-04 | PATCH routes (investors/employees/businesses), GET documents/:id, edit modals on detail pages, journal Post button |
| 2026-12-19 | Admin → Render Static Site `yakin-group` (খুঁটিনাটির পাতা `detail?id=`), API সারাক্ষণ জাগানো UptimeRobot দিয়ে; সভার তালিকার bug (`type=upcoming/past` সময় ধরে) ঠিক |
| 2026-12-19 | মেনু বড় ও উজ্জ্বল (লেখা ১৬px সাদা, আইকন আকাশি, বেছে নেওয়া পাতা সোনালি, ভাগের শিরোনাম মোটা সোনালি), মেনুতে "পাসওয়ার্ড বদলান"; মোবাইল app-এ `change-password` পর্দা (প্রোফাইল → নিরাপত্তা), প্রোফাইলের ভূমিকার নাম ঠিক |
| 2026-12-19 | Admin-এ "পাসওয়ার্ড বদলান" পাতা (`/account/password` — মেনুর নামের পাশে চাবি, উপরের বারের নাম, সেটিংস → নিরাপত্তা); নিয়মের চেকলিস্ট, বদলের পরে নিজে থেকে আবার লগইন; server-এর বার্তা বাংলায় |
| 2026-12-19 | ঋণের migration (`20261219120000_loans_and_late_status` — loans, loan_products, loan_repayments + HR হাজিরার LATE; schema-য় ছিল, migration ছিল না) |
| 2026-12-19 | Render Singapore-এ (নতুন নাম yakin-group-api/admin), ডেটাবেস Neon-এ, health check `/health` |
| 2026-12-19 | লোগো, প্রিমিয়াম নকশা (login, মেনু, উপরের বার, ড্যাশবোর্ড, সব পাতার কার্ড/বোতাম/ছক), মোবাইলের আইকন ও splash, `/api/auth/me` ঠিক |
