# Step 7.1 – Critical Security Fixes & Supabase Storage Implementation Report

**Project:** GTA 6 Fan Hub  
**Framework:** Next.js `14.2.35` (App Router, JavaScript)  
**Database & Storage:** Supabase PostgreSQL & Supabase Storage (`blog-media`)  
**Deployment Target:** Vercel  
**Date:** December 2, 2026  

---

## Final Verdict: **READY AFTER FIXES**

All application-level security fixes, centralized admin authorization, Supabase Storage (`blog-media`) integration, `contact_submissions` persistence, Upstash fail-closed production rate limiting, and SQL migrations have been implemented and verified via `npm run build` and live `next start` security tests.

**Why `READY AFTER FIXES` (instead of `READY FOR VERCEL PREVIEW`):**  
Per safety rules, destructive/schema-changing SQL migrations were generated for review rather than executed remotely, and `.env.local` currently lacks `SUPABASE_SERVICE_ROLE_KEY` and Upstash Redis credentials (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`). Until those migrations are applied in the Supabase SQL Editor and those server environment variables are configured, Supabase-level RLS lockdown, `blog-media` uploads, `contact_submissions` inserts, and production rate-limited routes will remain blocked/unapplied.

---

## Pre-Change Backup & Database Consistency (Task 6)

- **Read-Only Backup Created:** Exported non-secret snapshot of `posts` (`4`), `vehicles` (`12`), `cheats` (`5`), `subscribers` (`0`), `media` (`0`), and `admin_users` metadata (`1`, excluding `password_hash`) to `C:\Users\KEERTHAN MS\.gemini\antigravity\brain\d70da119-3a7e-4726-a7a1-ef80a2e59e36\scratch\supabase-backup-2026-12-02.json`.
- **Cheats Discrepancy Investigation (`Spawn Buzzard`):**
  - `data/cheats.json` (both working tree and `HEAD`) contains `4` records (`$250,000`, `Unlimited Focus`, `Attack Force`, `Cycle Weather`) using directional arrow notation (`↑ → ↓ ←`).
  - Supabase `public.cheats` contains `5` records: the extra row (`id: 1`, `name: "Spawn Buzzard"`, `category: "Vehicles"`, `code_ps: "Circle, Circle, L1"`, `code_xbox: "B, B, LB"`) was created at `2026-11-30T06:45:26Z`—16 seconds after `admin_users`/`vehicles`/`posts` were seeded and ~60 seconds before the 4 `data/cheats.json` rows (`06:46:27Z`–`06:46:33Z`).
  - **Assessment:** `"Spawn Buzzard"` is a manual smoke-test/sample entry (truncated GTA V Buzzard code) created during initial Nov 30 migration testing, not part of `data/cheats.json`. **Not deleted**, per safety rules.
- **Contact Submissions Verification:** Confirmed `public.contact_submissions` is missing in live Supabase (`PGRST205`). Migration `002_contact_submissions.sql` created to provision it.

---

## 1. Security Vulnerabilities Found

1. **Unauthenticated Admin Write & Upload APIs (Critical):** `POST`/`DELETE` on `/api/posts`, `/api/vehicles`, `/api/cheats`, and `POST` on `/api/upload` lacked server-side session verification, allowing anonymous mutations.
2. **Unauthenticated Draft Enumeration & Disk Fallback Leak (High):** `GET /api/posts?status=Draft` had no auth check, and empty Supabase results fell back to disk `.mdx` files.
3. **Permissive Supabase RLS & Anon Exposure (Critical):** `scripts/supabase-schema.sql` granted `ALL` to `anon, authenticated` and used `USING (true) WITH CHECK (true)`, exposing `public.admin_users` (including `password_hash`), `public.subscribers`, `public.media`, and `Draft` posts directly via `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. **Missing Supabase Storage Integration & Bucket (High):** `lib/storage.js` lacked Supabase Storage support and no `blog-media` bucket existed, causing uploads on Vercel to fail with HTTP `503`; no authenticated delete endpoint existed.
5. **Missing `contact_submissions` Persistence (Medium):** `public.contact_submissions` table did not exist and `/api/contact` discarded submitted `name`, `subject`, and `message`.
6. **Silent In-Memory Rate Limit Fallback in Production (Medium):** `lib/rateLimit.js` silently fell back to per-instance in-memory `Map` in production when Upstash Redis credentials were absent.

---

## 2. Files Modified & Created

### Modified Application Files
- [`lib/supabase.js`](file:///d:/gta/lib/supabase.js) — Split public `getSupabase()` (anon key, respects RLS) from server-only `getSupabaseAdmin()` (`SUPABASE_SERVICE_ROLE_KEY`, blocks browser calls, refuses anon fallback in production).
- [`lib/auth.js`](file:///d:/gta/lib/auth.js) — Added centralized `extractSessionToken()` and `requireAdmin()` (`401` unauthenticated, `403` insufficient role); updated `findAdminUser()` and `updateAdminLastLogin()` to use `getSupabaseAdmin()`.
- [`lib/storage.js`](file:///d:/gta/lib/storage.js) — Implemented Supabase Storage upload/delete (`blog-media` bucket via `getSupabaseAdmin()`, `upsert: false`) and safe filename validation in `deleteMedia()`.
- [`lib/rateLimit.js`](file:///d:/gta/lib/rateLimit.js) — Enforced fail-closed `misconfigured: true` in `NODE_ENV === 'production'` / `VERCEL === '1'` when Upstash credentials are missing; awaited `EXPIRE` on new keys.
- [`app/api/posts/route.js`](file:///d:/gta/app/api/posts/route.js) — Enforced `requireAdmin` on `POST`/`DELETE` and non-published `GET` queries; added input/slug validation and `getSupabaseAdmin()` persistence; fixed empty-result disk fallback.
- [`app/api/vehicles/route.js`](file:///d:/gta/app/api/vehicles/route.js) — Enforced `requireAdmin` on `POST`/`DELETE`; added validation/clamping and `getSupabaseAdmin()` persistence.
- [`app/api/cheats/route.js`](file:///d:/gta/app/api/cheats/route.js) — Enforced `requireAdmin` on `POST`/`DELETE`; added ID/field validation and `getSupabaseAdmin()` persistence.
- [`app/api/upload/route.js`](file:///d:/gta/app/api/upload/route.js) — Enforced `requireAdmin` on `POST` and added admin-authenticated `DELETE /api/upload` verifying the `public.media` record and rejecting path traversal.
- [`app/api/contact/route.js`](file:///d:/gta/app/api/contact/route.js) — Added `rate.misconfigured` (`503`) handling, strict validation, and `public.contact_submissions` persistence via `getSupabaseAdmin()`.
- [`app/api/subscribers/route.js`](file:///d:/gta/app/api/subscribers/route.js) — Switched to `requireAdmin`, `getSupabaseAdmin()`, ID validation, and `rate.misconfigured` (`503`) handling.
- [`app/api/auth/login/route.js`](file:///d:/gta/app/api/auth/login/route.js) — Added `rate.misconfigured` (`503`) handling.
- [`app/api/auth/change-password/route.js`](file:///d:/gta/app/api/auth/change-password/route.js) — Switched to `requireAdmin` (`401`/`403`) and `getSupabaseAdmin()`.
- [`app/api/db-test/route.js`](file:///d:/gta/app/api/db-test/route.js) — Switched production guard to `requireAdmin()`.
- [`app/admin/page.js`](file:///d:/gta/app/admin/page.js) — Gated `/api/db-test` and `/api/subscribers` fetches on `isAuthenticated`; checked `res.ok` before updating state on post save/delete.
- [`.env.local.example`](file:///d:/gta/.env.local.example) — Documented `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and `blog-media` storage configuration.

### Created Migration & Setup Files
- [`supabase/migrations/001_security_hardening.sql`](file:///d:/gta/supabase/migrations/001_security_hardening.sql)
- [`supabase/migrations/002_contact_submissions.sql`](file:///d:/gta/supabase/migrations/002_contact_submissions.sql)
- [`supabase/migrations/003_storage_blog_media.sql`](file:///d:/gta/supabase/migrations/003_storage_blog_media.sql)
- [`supabase/STORAGE_SETUP.md`](file:///d:/gta/supabase/STORAGE_SETUP.md)

---

## 3. SQL Migrations Generated

| File | Purpose | Status |
| :--- | :--- | :--- |
| `supabase/migrations/001_security_hardening.sql` | Revokes `anon`/`authenticated` `ALL` privileges, drops `USING (true)` policies, denies `anon` access to `admin_users`, `subscribers`, `media`, restricts `anon` `SELECT` to published posts, vehicles, and active cheats. | Generated for review (not yet executed in Supabase Dashboard) |
| `supabase/migrations/002_contact_submissions.sql` | Creates `public.contact_submissions` with indexes and deny-all `anon`/`authenticated` RLS. | Generated for review (not yet executed in Supabase Dashboard) |
| `supabase/migrations/003_storage_blog_media.sql` | Creates `blog-media` bucket (`5 MB`, `JPEG`/`PNG`/`WebP`/`AVIF`, public read) and denies `anon`/`authenticated` `INSERT`/`UPDATE`/`DELETE` on `storage.objects`. | Generated for review (not yet executed in Supabase Dashboard) |

---

## 4. RLS Policies Implemented (in Migrations `001`–`003`)

- **`public.admin_users`:** `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)` (zero client exposure).
- **`public.subscribers`:** `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)` (reads/deletes require admin session + `service_role`; inserts go through validated, rate-limited `/api/subscribers`).
- **`public.contact_submissions`:** `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)` (inserts go through validated, rate-limited `/api/contact` via `service_role`).
- **`public.media`:** `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`.
- **`public.posts`:** `FOR SELECT TO anon, authenticated USING (LOWER(status) = 'published')` (drafts hidden from `anon`).
- **`public.vehicles`:** `FOR SELECT TO anon, authenticated USING (true)`.
- **`public.cheats`:** `FOR SELECT TO anon, authenticated USING (active = true)`.
- **`storage.objects` (`blog-media`):** `FOR SELECT TO anon, authenticated USING (bucket_id = 'blog-media')`; `INSERT`, `UPDATE`, `DELETE` blocked for `anon` and `authenticated`.

---

## 5. API Authentication Changes

Centralized `requireAdmin(request)` in [`lib/auth.js`](file:///d:/gta/lib/auth.js) validates the `HttpOnly` HMAC-SHA256 `gta_admin_session` cookie (or `Bearer` token), enforces `superadmin`/`admin`/`editor` roles, returns `401` on missing/invalid/expired tokens, and returns `403` on non-admin roles across:
- `GET /api/posts?status=Draft`, `POST /api/posts`, `DELETE /api/posts`
- `POST /api/vehicles`, `DELETE /api/vehicles`
- `POST /api/cheats`, `DELETE /api/cheats`
- `POST /api/upload`, `DELETE /api/upload`
- `GET /api/subscribers`, `DELETE /api/subscribers`
- `POST /api/auth/change-password`
- `GET /api/db-test` (`NODE_ENV === 'production'`)

---

## 6. Storage Implementation

- Implemented `uploadMedia()` and `deleteMedia()` in [`lib/storage.js`](file:///d:/gta/lib/storage.js) targeting Supabase Storage bucket `blog-media` via server-only `getSupabaseAdmin()`.
- Preserved `5 MB` limit, forbidden extension blocklist, binary magic-byte inspection (`image/jpeg`, `image/png`, `image/webp`, `image/avif`), and cryptographic collision-proof filenames (`Date.now()-16hex-name.ext`) with `upsert: false` to prevent overwrites.
- Stores persistent public URLs and metadata in `public.media`; `DELETE /api/upload` requires admin auth, validates a flat filename, and verifies existence in `public.media` before deleting from `blog-media` and `public.media`.
- Local filesystem writes are strictly blocked in production/Vercel (HTTP `503` if unconfigured).

---

## 7. Contact Table Migration

- Created [`supabase/migrations/002_contact_submissions.sql`](file:///d:/gta/supabase/migrations/002_contact_submissions.sql) matching the exact payload fields in [`app/api/contact/route.js`](file:///d:/gta/app/api/contact/route.js): `id`, `name`, `email`, `category`, `subject`, `message`, `created_at`, with indexes on `created_at DESC`, `category`, and `email`, and deny-all `anon`/`authenticated` RLS.

---

## 8. Upstash Configuration Requirements

Existing endpoint limits preserved in [`lib/rateLimit.js`](file:///d:/gta/lib/rateLimit.js):
- `auth_login`: `5` attempts per `15 minutes`
- `contact`: `5` submissions per `hour`
- `newsletter_sub`: `10` submissions per `hour`

**Production behavior:** Missing `UPSTASH_REDIS_REST_URL` or `UPSTASH_REDIS_REST_TOKEN` in `NODE_ENV === 'production'` or `VERCEL === '1'` now returns `misconfigured: true`, causing those APIs to respond with HTTP `503` instead of silently falling back to an isolated in-memory `Map`. Both variables must be set in Vercel Preview and Production.

---

## 9. Security Test Results

Tested live against the compiled production build (`npx next start -p 3005`, `NODE_ENV=production`) without modifying production data:

| Test Case | Observed Result | Status |
| :--- | :--- | :--- |
| All public pages (`/`, `/blog`, `/blog/gta6-release-date-confirmed`, `/vehicles`, `/cheats`, `/contact`, `/about`, `/guides`, `/news`, `/characters`, `/map`, `/admin`, `/robots.txt`, `/sitemap.xml`, `/rss.xml`) | All returned HTTP `200` | **PASS** |
| Anonymous `GET /api/posts?status=Draft` | HTTP `401` | **PASS** |
| Anonymous `POST /api/posts` & `DELETE /api/posts` | HTTP `401` / `401` | **PASS** |
| Anonymous `POST /api/vehicles` & `DELETE /api/vehicles` | HTTP `401` / `401` | **PASS** |
| Anonymous `POST /api/cheats` & `DELETE /api/cheats` | HTTP `401` / `401` | **PASS** |
| Anonymous `POST /api/upload` & `DELETE /api/upload` | HTTP `401` / `401` | **PASS** |
| Anonymous `GET /api/subscribers`, `DELETE /api/subscribers`, `POST /api/auth/change-password`, `GET /api/db-test` | All HTTP `401` | **PASS** |
| Invalid JWT on `POST /api/posts`, `POST /api/upload` | HTTP `401` / `401` | **PASS** |
| Authenticated non-admin role (`role: "viewer"`) on `POST /api/posts`, `POST /api/upload` | HTTP `403` / `403` | **PASS** |
| Valid `superadmin` session on `GET /api/posts?status=Draft`, `GET /api/subscribers`, `GET /api/db-test` | HTTP `200` | **PASS** |
| Production rate limiting without Upstash env vars (`POST /api/auth/login`, `/api/contact`, `/api/subscribers`) | HTTP `503` (safe config error, no silent memory fallback) | **PASS** |
| Production upload without `SUPABASE_SERVICE_ROLE_KEY` (`POST /api/upload` with valid PNG + admin cookie) | HTTP `503` (no local disk write in production) | **PASS** |
| `GET /api/auth/me` in `NODE_ENV=production` without `SUPABASE_SERVICE_ROLE_KEY` | Returned `{ authenticated: false }` because `getSupabaseAdmin()` refuses `anon` fallback in production | **EXPECTED (Blocked on missing env var)** |
| Supabase-level `anon` denials (`admin_users`, `subscribers`, `contact_submissions`) & live `blog-media` upload/delete | Migration SQLs generated; awaiting execution in Supabase SQL Editor & `SUPABASE_SERVICE_ROLE_KEY` setup | **PENDING MIGRATION APPLY** |

---

## 10. Build Results

- `npm install`: Exited `0` (`up to date, audited 529 packages in 6s`; audit reports 9 vulnerabilities: 3 moderate, 4 high, 2 critical).
- `npm run build`: Exited `0` (Next.js `14.2.35`, `24/24` static/SSG routes and `11` dynamic API routes compiled with zero lint/type/client-server boundary errors).

---

## 11. Remaining Blockers Before Vercel Preview / Production

1. **Execute SQL Migrations in Supabase Dashboard** (in order: `001_security_hardening.sql`, `002_contact_submissions.sql`, `003_storage_blog_media.sql`) and verify `anon` requests to `admin_users`, `subscribers`, and `contact_submissions` are denied (`401`/`403`/`PGRST`).
2. **Add `SUPABASE_SERVICE_ROLE_KEY`** to `.env.local` (for local production-mode testing) and Vercel Environment Variables (Preview & Production).
3. **Add `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`** to Vercel Environment Variables (Preview & Production) so login, contact, and subscriber endpoints do not return `503`.
4. **Update Hardcoded Domain URLs** (`https://gta6fanpage.com`) in page metadata/JSON-LD/RSS to `NEXT_PUBLIC_BASE_URL` / your newly registered GTA 6 domain before production launch.
5. **Test Live Storage Upload/Delete & Contact Persistence** once `002`/`003` and `SUPABASE_SERVICE_ROLE_KEY` are configured.
