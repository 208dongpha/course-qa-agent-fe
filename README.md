# Course Q&A Agent — Frontend

Next.js App Router frontend for **Course Q&A Agent**, a class-scoped study assistant. Students ask questions against the approved materials of their own class and receive streamed answers with citations; trainers curate materials, tickets and quizzes; administrators manage accounts, classes and platform configuration.

This repository is the frontend half of a two-repository project:

- **Frontend:** [208dongpha/course-qa-agent-fe](https://github.com/208dongpha/course-qa-agent-fe)
- **Backend:** [208dongpha/course-qa-agent-be](https://github.com/208dongpha/course-qa-agent-be)

## Product overview

- **Class-scoped by design:** every class has its own materials, syllabus, members, tickets and teaching settings. The UI always sends the active class ID to the API.
- **Answers with evidence:** chat answers stream with citation chips and source excerpts instead of presenting unsourced model text.
- **Teacher oversight:** trainers approve source material, review questions/tickets and control what students can use.
- **Admin-operated:** accounts and classes are provisioned by administrators; there is no self-registration.

### Roles

| Role | Main areas |
|---|---|
| `student` | Class list/catalog and join requests; class overview, syllabus, Q&A chat, tickets and members. |
| `trainer` | Teacher home and class workspace; materials, syllabus, Q&A, ticket inbox, members, settings and quizzes. |
| `teaching_assistant` | Teacher-facing workspace where the backend permits it; can review/approve enrollment requests for a class they belong to. Trainer-only management actions remain restricted. |
| `admin` | Admin onboarding (`/dashboard/*`) and administration (`/admin/*`): users, classes, bulk import, email queue, model/retrieval settings and system health. |

Role-based navigation and redirects are UX only. The backend re-checks every request and enforces class scope and RBAC.

## Core capabilities

### Public site and session

- Landing page and a dedicated login page.
- Database-backed login through `POST /api/auth/login`; there is **no demo-auth or mock-session fallback** in the login form.
- After login the client stores the JWT and role (`qa.auth.token`, `qa.auth.role` in localStorage), sets the same role/token as cookies for middleware route gating, and redirects to the role home.
- Account profile view, display-name update and password change.

### Student workspace

- Browse enrolled classes and the class catalog; request to join or cancel a pending request.
- Class workspace tabs: Overview, Syllabus, Q&A Chat, My Tickets and Members.
- Chat supports streaming answers, progress states, citations/source excerpts, suggested follow-up questions, daily quota display, answer feedback and “ask teacher” ticket creation.
- Chat history sidebar: reopen, rename, pin, search and delete conversations.
- Student ticket list with unread replies, resolve/reopen state and ticket details.

### Trainer workspace

- Teacher home with class counts, pending join requests, action items and a content-gap overview.
- Class workspace tabs: Overview, Syllabus, Q&A Chat, Tickets, Quizzes, Members and Course Settings.
- Materials: upload, list/search, preview/download, approve/reject, retry and delete/replace. The backend accepts PDF, DOCX, PPTX, XLSX, Markdown and plain text.
- Syllabus roadmap and class information/configuration, including template copying where supported.
- Ticket inbox with class filters, thread replies, resolve and reopen.
- Quiz list and review: import from Excel, edit metadata/questions, approve/reopen and export approved quizzes. A regeneration action is present in the review UI, but no generator is configured on `main`; the backend returns `503` until AI-149/AI-150 work is integrated.

### Admin workspace

- `/dashboard/*` — onboarding surface: classes, accounts, Excel bulk import, email sender/queue.
- `/admin/*` — administration surface: home/notifications, users, classes, email, import history, reports, settings and system health.
- Settings include SMTP/email configuration, admin-managed Gemini key pool/model selection, retrieval thresholds and a retrieval test.
- System health shows PostgreSQL, Qdrant and LLM status.
- `/admin/reports` is currently an empty-state placeholder because no moderation-reports API exists yet.

## Architecture

```mermaid
flowchart LR
    Browser[Next.js App Router] -->|REST, Bearer JWT| API[FastAPI backend]
    Browser -->|SSE POST /api/chat| API
    API --> PG[(PostgreSQL)]
    API --> QD[(Qdrant)]
    API --> Gemini[Google Gemini]
    API --> SerpApi[SerpApi optional]
```

- **App Router:** public pages live outside the authenticated shell; authenticated pages live under `app/(shell)/` and render inside `AppShell` (navbar + role sidebar + guards).
- **Route protection:** `middleware.ts` checks the `qa.auth.role` cookie and redirects unauthenticated/unauthorized paths; `AuthGuard` reads localStorage and handles client-side session UX. Both are UX gates only — the FastAPI backend is the security boundary.
- **API access:** API clients in `lib/` and feature modules call `NEXT_PUBLIC_API_URL` with `Authorization: Bearer <token>`.
- **Streaming:** `hooks/use-chat-stream.ts` posts to `POST /api/chat` and parses SSE `progress`, `token`, `citation`, `suggestions`, `done` and error events.
- **No shared runtime:** the frontend contains no backend logic; API contracts are owned by the backend repository.
- **Build-time API URL:** `NEXT_PUBLIC_*` values are baked into the client bundle. Changing `NEXT_PUBLIC_API_URL` requires restarting `next dev` or rebuilding the Docker image.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.3 App Router |
| UI runtime | React 19.2 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS v4, CSS tokens in `app/globals.css` |
| Components | shadcn/ui primitives, Radix UI, Lucide icons, Sonner toasts |
| Animation | Motion |
| Markdown | react-markdown, remark-gfm, remark-breaks |
| Icons/files | lucide-react, react-file-icon |
| Tests | Vitest 3, jsdom |
| Lint | ESLint 9 with `eslint-config-next` (flat config) |
| Packaging | Next.js standalone output, Docker |

## Repository map

```text
.
├── app/
│   ├── (shell)/              # authenticated routes and role workspaces
│   ├── login/                # public login page
│   ├── landing/              # public landing page
│   ├── globals.css           # design tokens and global styles
│   └── layout.tsx
├── components/
│   ├── ui/                   # shared primitives and shell (AppShell, AuthGuard, nav-config)
│   └── shared/               # reusable product components
├── features/                 # feature modules: chat, documents, quizzes, tickets, history, ...
├── hooks/                    # cross-feature hooks (chat stream, layout helpers)
├── lib/                      # API clients and helpers
├── docs/design/              # per-story design notes
├── middleware.ts             # cookie-based route gating
├── next.config.ts            # standalone output
├── package.json
└── vitest.config.ts
```

## Getting started

### Prerequisites

- **Node.js 20** and npm. The production image uses `node:20-slim`; the repository does not declare a separate `engines` range.
- A running backend at `http://localhost:8000` (or another URL set through `NEXT_PUBLIC_API_URL`).
- Backend seed accounts if you are using the local demo data.

### Local development

```bash
npm ci
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL if the backend is not on :8000
npm run dev
```

Open `http://localhost:3000`. The login page calls the real backend; there is no client-side mock authentication.

### Configuration

`.env.example` documents the only frontend-specific variable:

| Variable | Default | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend base URL, no trailing slash. Baked into the bundle at build time. |

Never commit `.env.local` or real credentials. The frontend has no server-side secrets. The backend must allow the frontend origin in its `CORS_ORIGINS` setting; local defaults cover the common localhost ports.

### Docker

```bash
docker compose up -d --build
```

The compose file builds the frontend with `NEXT_PUBLIC_API_URL` as a build argument (default `http://localhost:8000`) and serves the standalone Next.js output on port `3000`. Run the backend stack separately from the backend repository. Both local and Docker frontend modes use port `3000`; run either the local dev server or the container, not both.

To point a Docker build at another backend:

```bash
NEXT_PUBLIC_API_URL=https://api.example.com docker compose build
```

The value is compiled into the client bundle; rebuild after changing it.

### Tests, lint and build

```bash
npm test          # vitest run
npm run lint      # eslint (flat config)
npm run build     # next build
npm run start     # serve the production build
```

The test suite uses Vitest and jsdom. This README does not claim a current pass count; run the commands against the revision you are using.

### CI

`.gitlab-ci.yml` currently defines:

- a lint job (`npm run lint`), marked `allow_failure: true`
- a production build job (`npm run build`) with a dummy build-time API URL

There is no test job in the current CI file and no CD/deploy job. A green pipeline therefore does not yet prove lint-clean code or a live deployment.

## Route map

| Area | Routes |
|---|---|
| Public | `/`, `/landing`, `/login`; `/styleguide` is also allowed by middleware |
| Shared authenticated | `/account` |
| Student | `/student/home`, `/student/classes`, `/student/class/[id]/{overview,syllabus,agent,tickets,members}` |
| Trainer / TA | `/teacher/home`, `/teacher/classes`, `/teacher/account`, `/teacher/settings`, `/teacher/class/[id]/{overview,syllabus,agent,tickets,quizzes,members,settings}` |
| Quiz authoring | `/teacher/class/[id]/quizzes`, `/teacher/class/[id]/quizzes/import`, `/teacher/class/[id]/quizzes/[quizId]` |
| Admin onboarding | `/dashboard`, `/dashboard/courses`, `/dashboard/accounts`, `/dashboard/import`, `/dashboard/email` |
| Admin | `/admin`, `/admin/home`, `/admin/users`, `/admin/classes`, `/admin/email`, `/admin/history`, `/admin/reports`, `/admin/settings`, `/admin/system` |

`/student/class/[id]/proposals` is a compatibility redirect to the student tickets page. `/admin/reports` is a placeholder surface. The route map describes frontend surfaces; the backend may still restrict individual actions by role or class membership.

## Project conventions

- Put authenticated pages under `app/(shell)/`; keep public pages outside the shell.
- Put shared primitives in `components/ui/`; put feature-specific components in `features/<module>/`; use `components/shared/` for reusable product compositions.
- Keep API clients in `lib/` or the owning feature module. Do not call the backend from arbitrary components without a client helper.
- Add sidebar entries and role rules in `components/ui/nav-config.ts`; do not hardcode menu JSX.
- Use semantic Tailwind/shadcn tokens from `app/globals.css`. Do not hardcode colors or re-implement shared primitives.
- The backend is the authorization boundary; client route hiding is not protection.

## Documentation

- [Product brief](PRODUCT.md)
- [UI foundation](docs/design/ai-121-ui-foundation.md)
- [RBAC](docs/design/ai-27-rbac.md)
- [Login page](docs/design/ai-25-ui-login-page.md)
- [Admin dashboard](docs/design/ai-31-admin-dashboard.md)
- [Student chat interface](docs/design/ai-59-student-chat-interface.md)
- [Trainer ticket inbox](docs/design/ai-83-trainer-ticket-inbox-ui.md)
- [Content-gap UI](docs/design/ai-91-content-gap-ui.md)
- [Quiz review/approve/export UI](docs/design/ai-151-quiz-review-approve-export-ui.md)
- [UI hardening](docs/design/ai-131-ui-hardening.md)

Some feature-level `README.md` files and design notes describe the state of a particular story. Treat current code and API contracts as authoritative when they disagree.

## Status and limitations

This README describes the tracked code on the `main` branch, not feature branches or uncommitted work.

- **Quiz generation is not available:** the review UI exposes a regenerate action, but `main` has no configured generator; the backend returns `503` until AI-149/AI-150 work is integrated. AI-150 confidence/validation metadata is not part of this snapshot.
- **No student quiz-taking UI:** quiz authoring/review/export exists; student delivery, timers and grading screens are not part of this snapshot.
- **No attendance UI:** attendance/holiday models and migrations exist on the backend, but this frontend does not expose an attendance workspace.
- **Admin reports is a placeholder:** there is no moderation-reports API yet, so `/admin/reports` renders an honest empty state.
- **Teaching assistants are not trainers:** the teacher portal is visible to TAs, but trainer-only backend guards still apply. Materials, quizzes and class settings currently require `TRAINER` or `ADMIN`; the ticket inbox is `TRAINER`-only. TA access is limited to the class/chat surfaces and enrollment-request approval where membership allows.
- **Lint is advisory in CI:** the lint job is allowed to fail; use `npm run lint` locally before merging.
- **No live deployment or all-green test claim:** CI and a Docker build exist, but this README does not verify a deployed environment or a current full test result.
- **Some design notes are historical:** verify behavior against the current code and backend contracts.
