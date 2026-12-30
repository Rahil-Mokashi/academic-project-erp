# APRS — Academic Project Repository & Skill Mapping System

A full-stack platform for managing college academic projects, tracking student skills, and bridging the gap between student capabilities and industry requirements. Built for **RSCOE** (Rajarshi Shahu College of Engineering).

---

## Try it in two minutes

No cloud account and no `.env` needed. Demo mode runs Postgres in memory with fictional data.

```bash
(cd shared && npm install) && (cd server && npm install) && (cd client && npm install)
cd server && npm run demo        # API on http://localhost:5000
cd client && npm run dev         # in a second terminal: http://localhost:5173
```

Sign in with password `Password@123` as `RBT24DEMO001` (student), `demoguidea@example.com` (teacher), `expert@example.com` or `admin@example.com`. File storage and email are not configured in demo mode; uploads are refused with a message that says so. Demo mode refuses to start with `NODE_ENV=production`.

## What is different here

- **Skill Passport.** Each skill is Claimed, Built or Reviewed, with the project, phases and review scores behind it. No percentages. Students share it with a link they can switch off.
- **Topic check.** While a student types an idea, similar earlier projects appear with the words they share. It never blocks, and private work stays unnamed.

## Screenshots

All people and projects are fictional (names like "Meera Sample", IDs like `RBT24DEMO001`). Taken from demo mode.

| | |
|---|---|
| **Skill Passport**<br>![Skill Passport](docs/screenshots/skill-passport.png) | **Review with a rubric**<br>![Review](docs/screenshots/review.png) |
| **Topic check**<br>![Topic check](docs/screenshots/topic-check.png) | **Student board** (six phases)<br>![Student board](docs/screenshots/student-dashboard.png) |
| **Student tracker**<br>![Student tracker](docs/screenshots/student-tracker.png) | **Account approvals** (admin)<br>![Approvals](docs/screenshots/admin-overview.png) |
| **Landing**<br>![Landing page](docs/screenshots/landing.png) | **Home**<br>![Home](docs/screenshots/home.png) |
| **Sign in** (email or PRN)<br>![Sign in](docs/screenshots/login.png) | **Branch selection**<br>![Branch selection](docs/screenshots/branch-selection.png) |

<img src="docs/screenshots/phone.png" alt="Home, task board and review on a phone" width="720">

---

## 🚀 Tech Stack

### Frontend
| Tech | Version | Purpose |
|---|---|---|
| React | 18 | UI library |
| Vite | 7 | Build tool & dev server |
| React Router DOM | 6 | Client-side routing |
| Axios | 1.14 | HTTP client with auto-refresh interceptor |
| Recharts | 3 | Monthly trend chart |
| Lucide React | 0.294 | Icon set |
| React Hot Toast | 2 | Toast notifications |

### Backend
| Tech | Version | Purpose |
|---|---|---|
| Node.js | 22.12+ | Runtime |
| Express | 5 | HTTP framework |
| Drizzle ORM | 0.45 | Type-safe SQL query builder |
| Zod | 4 | Request validation schemas |
| bcryptjs | 3 | Password hashing |
| jsonwebtoken | 9 | JWT auth (access 15 min + refresh 7 days) |
| helmet | 8 | HTTP security headers |
| cors | 2 | Cross-origin resource sharing |
| express-rate-limit | 8 | Rate limiting |
| undici | 7 | Custom DNS dispatcher (Cloudflare 1.1.1.1) |
| dotenv | 17 | Environment variable loading |

### Cloud Services
| Service | Purpose |
|---|---|
| **Neon** (PostgreSQL) | Serverless Postgres database via `@neondatabase/serverless` |
| **Cloudflare R2** | Object storage for project file uploads (S3-compatible via `@aws-sdk`) |
| **Resend** | Transactional email (password reset, notifications) |

### Dev / Tooling
| Tool | Purpose |
|---|---|
| drizzle-kit | Schema migrations & DB studio |
| npm or pnpm | Package manager (npm lock files are committed) |
| PGlite | Postgres in memory, for tests and demo mode |
| `node:test`, GitHub Actions | Tests and CI |
| Vite HMR | Hot module replacement in dev |

---

## 🗄️ Database Schema (PostgreSQL / Neon)

11 tables managed with Drizzle ORM:

- **users** — students, teachers, industry experts, admins; new teacher and expert accounts start as `pending`
- **projects** — project records linked to a student
- **project_phases** — 6 phases per project with completion tracking
- **project_files** — R2 file references attached to projects
- **project_members** — team members on a project
- **feedback** — rubric-based feedback from teachers/experts
- **notifications** — in-app notification feed
- **project_categories** — teacher-made categories
- **announcements** — posts to one branch
- **passport_shares** — hashed tokens of shared Skill Passports
- **refresh_tokens** — JWT refresh token store

SQL migrations are in `server/drizzle/`. Those after the baseline only add columns and tables.

---

## 🏗️ Project Structure

```
project-management-system/
├── shared/                   Code shared between client & server
│   ├── scoring.js            Rubric (0-10) to stars (1-5)
│   └── validation/
│       └── schemas.js        Zod schemas — single source of truth for
│                              request validation, imported by both sides
│
├── client/                   React + Vite frontend
│   └── src/
│       ├── pages/
│       │   ├── auth/         Login, Signup, ForgotPassword, ResetPassword
│       │   ├── common/       Landing, RoleSelection, BranchSelection, Profile, Help
│       │   └── dashboards/   Home, Student, Teacher, IndustryExpert
│       ├── components/
│       │   └── layout/       DashboardLayout
│       ├── context/           AuthContext, ThemeContext
│       └── services/          Axios API service layer
│
├── server/                   Node.js + Express backend
│   └── src/
│       ├── controllers/      auth, project, student, user, feedback,
│       │                     notification, analytics, file
│       ├── routes/           REST routes
│       ├── middleware/        validate, upload, auth
│       ├── models/ (Drizzle)  schema definitions
│       ├── config/            db.js (Neon), r2.js (Cloudflare R2)
│       ├── validators/        schemas.js (re-exports /shared/validation)
│       ├── policies/          Who may see or change a project
│       ├── services/          skillPassport.js, similarity.js
│       └── utils/             email.js (Resend)
│   ├── drizzle/              SQL migrations
│   ├── test/                 node:test suites on in-memory Postgres
│   └── scripts/
│       ├── demo.js           Demo mode
│       ├── dns-fix.js        Cloudflare 1.1.1.1 DNS preload (for Neon on restricted networks)
│       ├── migrate.js        HTTP-based SQL migration runner
│       └── test-api.js       End-to-end API checks
│
├── docs/                     SRS, task notes
├── package.json              Root workspace scripts
└── README.md
```

---

## ⚡ Quick Start

### Prerequisites
- **Node.js** 22.12 or newer (the server loads the shared ES modules with `require`)
- **pnpm** (`npm install -g pnpm`)
- A [Neon](https://neon.tech) PostgreSQL database
- A [Cloudflare R2](https://dash.cloudflare.com) bucket
- A [Resend](https://resend.com) API key

### 1. Install Dependencies
```bash
pnpm install
cd shared && pnpm install
cd ../client && pnpm install
cd ../server && pnpm install
```

### 2. Configure Server Environment
Create `server/.env`:
```env
PORT=5000
NODE_ENV=development

# Neon PostgreSQL
DATABASE_URL=postgresql://user:password@host-pooler.neon.tech/neondb?sslmode=require
DIRECT_URL=postgresql://user:password@host.neon.tech/neondb?sslmode=require

# JWT
# production refuses to start without both
JWT_SECRET=<128-char hex>
JWT_REFRESH_SECRET=<128-char hex>
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Cloudflare R2
R2_ACCOUNT_ID=your_account_id
R2_ACCESS_KEY_ID=your_access_key
R2_SECRET_ACCESS_KEY=your_secret_key
R2_BUCKET_NAME=your_bucket_name

# Resend
RESEND_API_KEY=re_xxxxxxxxxxxx
FROM_EMAIL=onboarding@resend.dev

# Client address, for reset links and CORS
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173
```

### 3. Run Database Migration
```bash
cd server
pnpm db:migrate
```
Run this after every update, **before** the new server starts. Statements that were already applied are skipped.

Create the first admin (the sign-up form does not offer this role):
```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='<strong password>' node -r ./scripts/dns-fix.js scripts/create-admin.js
```

### 4. Start Development
```bash
# From the root:
pnpm dev           # starts both client and server concurrently

# Or individually:
cd client && pnpm dev       # React app  →  http://localhost:5173
cd server && pnpm dev       # API server →  http://localhost:5000
```

---

## 🎯 Features

### Student
- Run a project through six phases on a board that works with mouse, touch and keyboard
- See similar earlier work while entering a topic, and fork approved public projects
- Invite team mates (they accept or decline) and ask a teacher to be mentor
- Read rubric reviews and branch announcements
- Build and share a Skill Passport

### Teacher
- Follow all students of a branch; set status, deadlines and categories
- Review a project with a rubric and comment, saved as one review
- See which waiting projects resemble earlier ones
- Post announcements that reach every student of the branch

### Industry Expert
- Browse public projects of all branches and evaluate them (innovation, feasibility, hireability)
- See students ordered by review score, always with the number of reviews

### Admin
- Everything a teacher can do, plus approving new teacher and expert accounts

### Who can see a project

| | Private | Department | Public | Change or delete |
|---|---|---|---|---|
| Owner | yes | yes | yes | yes |
| Accepted team member | yes | yes | yes | no |
| Student of the same branch | no | yes | yes | no |
| Other student | no | no | yes | no |
| Industry expert | no | no | yes | never |
| Teacher, admin | yes | yes | yes | yes |

Approval does not make a private project public. The rules are in `server/src/policies/project.policy.js`.

### System
- **JWT auth** with access + refresh token rotation
- **Role-based access control** (student / teacher / expert / admin)
- **Transactional emails** via Resend (password reset)
- **File storage** on Cloudflare R2 (up to 50 MB per file, 10 files and 100 MB per upload, content checked against the file type)
- **Rate limiting** per person for writes and uploads, per address for failed sign-ins (`TRUST_PROXY` for servers behind a proxy)
- **Helmet** security headers
- **Analytics API** — department stats, trends, students by review score
- **Dark Mode** — Toggle between light and dark themes
- **Shared validation** — the server and the sign-in and sign-up forms use the same Zod schemas (`/shared/validation`)

---

## 🔌 API Overview

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/signup` | — | Register (student/teacher/expert) |
| POST | `/auth/login` | — | Login, returns access + refresh tokens |
| POST | `/auth/refresh` | — | Rotate access token |
| POST | `/auth/logout` | ✅ | Invalidate refresh token |
| POST | `/auth/forgot-password` | — | Send reset email |
| POST | `/auth/reset-password/:token` | — | Reset password via token |
| PATCH | `/auth/update-password` | ✅ | Change password |
| GET | `/projects` | ✅ | List all projects (paginated, filterable) |
| POST | `/projects` | ✅ student | Create project |
| GET | `/projects/:id` | ✅ | Get project by ID |
| PATCH | `/projects/:id` | ✅ owner/staff | Update project |
| DELETE | `/projects/:id` | ✅ owner/staff | Delete project |
| PATCH | `/projects/:id/status` | ✅ teacher | Update project status |
| PATCH | `/projects/:id/phase` | ✅ owner/staff | Update one phase |
| PATCH | `/projects/:id/phases` | ✅ owner/staff | Update several phases |
| GET | `/projects/similar` | ✅ student | Topic check |
| GET | `/projects/overlaps` | ✅ teacher | Waiting projects that resemble others |
| GET | `/students` | ✅ teacher | All students |
| GET | `/students/branch/:branch` | ✅ teacher | Students by branch |
| GET | `/students/:id/skills` | ✅ | Student skill map |
| GET | `/users/me` | ✅ | Get own profile |
| PATCH | `/users/me` | ✅ | Update profile |
| POST | `/feedback` | ✅ teacher/expert | Submit feedback/rubric |
| GET | `/feedback/project/:id` | ✅ | Get project feedback |
| GET | `/notifications` | ✅ | Get notifications |
| PATCH | `/notifications/read-all` | ✅ | Mark all read |
| GET | `/passport/:userId` | ✅ | Skill Passport |
| POST, DELETE | `/passport/share` | ✅ student | Create or switch off the share link |
| GET | `/public/passport/:token` | — | Shared passport |
| GET, POST | `/announcements` | ✅ | Read; post (teacher/admin) |
| GET, PATCH | `/admin/approvals` | ✅ admin | Waiting accounts; approve or reject |
| GET | `/analytics/department/:branch` | ✅ staff/expert | Department stats |
| GET | `/analytics/top-students` | ✅ staff/expert | Students by review score |
| POST | `/files/upload` | ✅ | Upload file to R2 |
| GET | `/files/:key` | ✅ | Get signed download URL |
| DELETE | `/files/:key` | ✅ | Delete file from R2 |

---

## 🧪 Testing

Both suites run the real server on in-memory Postgres. They have not been run against Neon, R2 or Resend.

```bash
cd server
npm test                   # access rules, input, reviews, passport, topic check, demo mode
npm run test:api           # end-to-end walk through the API
npm run eval:similarity    # measures the topic check on 40 invented pairs
```

The topic check thresholds were chosen on 20 of those pairs. On the other 20 it warned for 7 of 10 similar pairs and for none of the 10 different ones. The set is small and hand-made, so this is not a general accuracy figure.

---

## 🔧 DNS Note

If you're on a restricted network (e.g., college Wi-Fi) that blocks `*.neon.tech` DNS resolution, the server automatically applies a DNS fix via `scripts/dns-fix.js`. This preload patches Node's `dns.lookup` and the undici global dispatcher to use **Cloudflare 1.1.1.1** for Neon hostnames. No manual configuration needed — it runs automatically with all `pnpm start/dev/migrate` scripts.


## 👥 Team
Built by a team of 6-7 students for RSCOE.

## 📄 License

[MIT](LICENSE). Copyright (c) 2026 APRS contributors (RSCOE project team).
