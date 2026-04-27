# CleanCity AI — Smart Waste Management Platform

A mobile-first, full-stack waste management web app connecting citizens, municipal admins, and field workers around real-time waste reporting. Built in one pass from the full spec.

## Design System

- **Aesthetic**: Eco-friendly, clean, modern — forest green primary, earthy neutrals, soft shadows
- **Typography**: Poppins (headings) + Inter (body), loaded via Google Fonts
- **Tokens**: All colors as HSL semantic tokens in `styles.css` (no hardcoded colors in components)
- **Radius**: 8px, mobile-first, light + dark themes
- **Components**: shadcn/ui restyled to match eco theme; Framer Motion for subtle transitions

## Auth & Roles

- Email/password only for v1 (Google OAuth deferred)
- Auto-confirm signups enabled (no email verification for demo)
- Forgot password → email link → `/reset-password` page to set new password
- Citizens use `/login`, admins use `/admin-login`, but both share the same Supabase auth pool — `profiles.role` decides post-login redirect
- Workers are created by admins (no public signup); they sign in via `/login` and are routed to the worker view based on role
- Route guards: protected layouts for citizen, admin, and worker areas check role from profile

## Database (Lovable Cloud / Supabase)

Tables:
- **profiles** — `id` (FK to auth.users), `name`, `email`, `role` (enum: citizen/admin/worker), `eco_points`, `reports_count`, `zone`, `avatar_url`
- **user_roles** — separate table for role assignments (security best practice), with `has_role()` security-definer function used in RLS
- **waste_reports** — `report_id`, `user_id`, `waste_type`, `lat`, `lng`, `address`, `photo_url`, `status` (pending/assigned/in-progress/resolved), `priority` (low/medium/high), `assigned_crew`, `sla_deadline`, `resolution_photo_url`, `rating`, timestamps
- **crews** — id, name, zone, active workers
- **fleet** — id, vehicle name, plate, crew assignment, status
- **pickup_schedule** — zone, day of week, waste type
- **eco_tips** — id, title, body, category

Setup:
- Public storage bucket `waste-photos` for citizen + worker uploads
- Trigger on `auth.users` insert auto-creates a `profiles` row with default role `citizen`
- RLS on every table; realtime enabled on `waste_reports` so citizens, admins, and workers see live status changes
- Eco-points auto-increment via trigger when a report is created

## Pages & Features

### Public
- **`/`** Landing — hero, mission, how-it-works, stats, CTAs
- **`/about`** — story, team, impact
- **`/login`** Citizen/worker login
- **`/register`** Citizen signup
- **`/forgot-password`** + **`/reset-password`**
- **`/admin-login`** Admin-only login (rejects non-admin roles)

### Citizen (`/dashboard`, `/report`, `/my-reports`, `/schedule`, `/leaderboard`, `/eco-tips`)
- **Dashboard**: greeting, eco-points badge, quick "Report Waste" CTA, recent reports, leaderboard rank
- **Report Waste**: capture/upload photo → photo sent to a server function calling Lovable AI Gateway (Gemini vision) which returns waste-type classification → tap-to-pin on Leaflet map or use device GPS → confirm address → submit
- **My Reports**: list + detail view, real-time status updates (Supabase realtime subscription), timeline (pending → assigned → in-progress → resolved), before/after photos when resolved
- **Schedule**: pickup days for the user's zone
- **Leaderboard**: top citizens by eco-points, current user highlighted
- **Eco Tips**: rotating cards with sustainability content

### Admin (`/admin/...`)
- **Dashboard**: KPI cards (open reports, SLA breaches, resolved today, avg response time)
- **Reports table**: filter by status/priority/zone/waste type, assign to crew, set priority, mark resolved with before/after photo upload
- **Live Map**: all reports as pins (color-coded by status) + crew GPS markers, real-time updates via Supabase realtime
- **Crew management**: CRUD crews and workers
- **Fleet management**: CRUD vehicles, assign to crews
- **Analytics**: charts (Recharts) for trends over time, hotspot heatmap, response-time distribution, waste-type breakdown
- **Settings**: SLA thresholds, zones

### Worker (`/worker/dashboard`, `/worker/job/$id`)
- Assigned jobs list, navigate to location (Leaflet route view), upload completion photo to mark resolved

## AI Classification

- Server function `classifyWaste` accepts a photo URL (or base64), calls Lovable AI Gateway with `google/gemini-2.5-flash` (vision-capable), and returns a structured `{ waste_type, confidence, notes }` via tool calling
- Client shows AI suggestion but lets the citizen override before submit
- Errors (429/402) surfaced as friendly toasts

## Realtime

- Citizens subscribe to their own reports
- Admins subscribe to all reports + crew location updates
- Workers subscribe to their assigned jobs

## Technical Notes

- TanStack Start file-based routing under `src/routes/` with separate route files per page (no hash-anchor sections); each has its own `head()` metadata
- Pathless layout routes for guards: `_citizen.tsx`, `_admin.tsx`, `_worker.tsx`, each calling `beforeLoad` to verify auth + role
- Two Supabase clients: browser client for components, admin client only inside server functions for trusted operations (e.g., assigning crews)
- Leaflet loaded client-side only (no SSR for map components) to avoid `window` errors
- Photo upload: client uploads directly to `waste-photos` bucket, then passes the public URL to `classifyWaste` server function
- Form validation with Zod everywhere (signup, report submit, admin actions)
- All colors via CSS custom properties in `styles.css`; Tailwind utilities pull from semantic tokens (`bg-primary`, `text-foreground`, etc.)

## Build Order

1. Design system (colors, fonts, tokens) + landing + about
2. Cloud setup: tables, RLS, trigger, storage bucket
3. Auth flows: register, login, admin-login, forgot/reset password, role-based redirect
4. Citizen: dashboard → report submission with AI + map → my reports (realtime) → schedule, leaderboard, eco tips
5. Admin: dashboard → reports table → live map → crew/fleet → analytics → settings
6. Worker: dashboard + job detail with completion upload
7. Polish, dark mode toggle, empty states, loading skeletons

## Out of Scope (v1)

- Google OAuth (email/password only)
- Seed data (start clean)
- Push notifications
- Mobile app wrappers
