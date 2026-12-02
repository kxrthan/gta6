# Step 7 – Supabase Integration and Production Readiness Report

**Project:** GTA 6 Fan Hub  
**Local Path:** `D:\gta`  
**Framework:** Next.js `14.2.35` (App Router, JavaScript, Tailwind CSS, Framer Motion)  
**Database:** Supabase PostgreSQL (`@supabase/supabase-js` `^2.119.2`)  
**Deployment Target:** Vercel  
**Verification Date:** December 2, 2026  

---

## Final Verdict: **READY AFTER FIXES**

The application builds cleanly (`npm run build` exits `0` across all 24 prerendered routes and 11 dynamic API routes), connects successfully to Supabase PostgreSQL, serves migrated `posts`, `vehicles`, and `cheats` data, and authenticates the existing `admin` account. However, **critical security, storage, and configuration blockers** must be resolved before deploying to Vercel Preview or Production:

1. **FAILED:** Admin write and upload APIs (`POST`/`DELETE` on `/api/posts`, `/api/vehicles`, `/api/cheats`, and `POST /api/upload`) lack server-side session authentication.
2. **FAILED:** Supabase Row Level Security (RLS) policies in `scripts/supabase-schema.sql` allow `anon` full read/write access (`USING (true) WITH CHECK (true)`) across all tables—live verification confirmed an anonymous client can read `admin_users` including `password_hash`.
3. **FAILED:** Supabase Storage is not implemented in `lib/storage.js` and no storage buckets exist in Supabase (`buckets: []`), causing `POST /api/upload` to return HTTP `503` on Vercel unless external storage or Supabase Storage is wired up.
4. **PARTIALLY VERIFIED:** `public.contact_submissions` does not exist in Supabase (`PGRST205`); `/api/contact` only upserts the sender's email into `subscribers` and does not persist contact messages.
5. **PARTIALLY VERIFIED:** Several pages still hardcode `https://gta6fanpage.com` instead of reading `NEXT_PUBLIC_BASE_URL`, and the Supabase migration changes are currently uncommitted on `main`.

---

## 1. Database Connection Status

| Check | Status | Details |
| :--- | :--- | :--- |
| Supabase Client Approach | **VERIFIED** | Uses `@supabase/supabase-js` (`createClient`) singleton cached on `globalThis._supabaseClient` in [`lib/supabase.js`](file:///d:/gta/lib/supabase.js), with `persistSession: false` and `autoRefreshToken: false` for stateless server-side usage. No direct `pg` or legacy `mysql2` driver is installed in [`package.json`](file:///d:/gta/package.json). |
| Supabase URL & Key Configuration | **VERIFIED** | Reads `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`) and prefers `SUPABASE_SERVICE_ROLE_KEY`, falling back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `SUPABASE_ANON_KEY`). Placeholder values (`your-project-id`, `your_supabase`, `example`) are safely rejected by `isPlaceholderOrEmpty()`. |
| Legacy Adapter Compatibility | **VERIFIED** | [`lib/db.js`](file:///d:/gta/lib/db.js) wraps `getSupabase` and `testConnection` for backward compatibility (`getDbPool`, `testDb`, legacy `query()`). |
| Server-Side Access & Isolation | **VERIFIED** | All Supabase client calls (`getSupabase()`) execute exclusively inside Server Components (`lib/posts.js`, `lib/data.js`) and Route Handlers (`app/api/**`). Client components under `components/` contain zero Supabase imports or environment variables. |
| Connection & Error Handling | **VERIFIED** | `testConnection()` in [`lib/supabase.js`](file:///d:/gta/lib/supabase.js) probes `admin_users` with a 4,000 ms timeout race. Live `GET /api/db-test` returned HTTP `200` (`success: true`, `provider: "supabase"`). |
| Read Fallback Edge Case | **PARTIALLY VERIFIED** | [`lib/posts.js`](file:///d:/gta/lib/posts.js) and [`app/api/posts/route.js`](file:///d:/gta/app/api/posts/route.js) check `if (!error && rows && rows.length > 0)`. If Supabase legitimately has `0` matching rows (e.g., all posts unpublished or deleted), reads silently fall back to local `content/posts/*.mdx` files on disk. |

---

## 2. Migration Verification

Read-only comparison against local seed sources (`content/posts/*.mdx`, `data/vehicles.json`, `data/cheats.json`) defined in [`scripts/migrate-to-supabase.js`](file:///d:/gta/scripts/migrate-to-supabase.js):

| Source vs. Target | Status | Details |
| :--- | :--- | :--- |
| Blog Posts (`content/posts/*.mdx` -> `public.posts`) | **VERIFIED** | 4 local `.mdx` files vs. 4 rows in Supabase `posts`. All 4 slugs match (`complete-cheat-codes-guide`, `gta6-release-date-confirmed`, `new-leaked-map-coordinates-discovered`, `top-10-things-to-do-first`); `missingPostSlugs: []`, `extraPostSlugs: []`. |
| Vehicles (`data/vehicles.json` -> `public.vehicles`) | **VERIFIED** | 12 local records vs. 12 rows in Supabase `vehicles` (`id` `1`–`12`). `missingVehIds: []`. Note: `scripts/migrate-to-supabase.js` omits `badge` and `color` during upsert, though existing DB rows currently have `badge` and `color` populated (with `badge: "CONFIRMED"` and `cover_subtitle: "SPOTTED IN TRAILER 1"` on `id: "1"`). |
| Cheats (`data/cheats.json` -> `public.cheats`) | **PARTIALLY VERIFIED** | 4 local records vs. 5 rows in Supabase `cheats`. All 4 local cheats exist (`$250,000`, `Unlimited Focus`, `Attack Force`, `Cycle Weather`), plus 1 extra row (`id: 1`, `name: "Spawn Buzzard"`, `category: "Vehicles"`, `active: true`). |
| Admin Users (`public.admin_users`) | **VERIFIED** | 1 `superadmin` account (`id: 1`, `username: "admin"`) exists in Supabase. |
| Contact Submissions (`public.contact_submissions`) | **FAILED** | Table `public.contact_submissions` does not exist in Supabase (`PGRST205: Could not find the table 'public.contact_submissions' in the schema cache`) and is not defined in [`scripts/supabase-schema.sql`](file:///d:/gta/scripts/supabase-schema.sql). |
| Subscribers & Media (`public.subscribers`, `public.media`) | **VERIFIED** | Both tables exist in Supabase with `0` rows currently. |

---

## 3. Table and Record Verification

Read-only inspection of live Supabase tables and [`scripts/supabase-schema.sql`](file:///d:/gta/scripts/supabase-schema.sql):

| Table | Exists | Row Count | Columns / Schema Notes | Status |
| :--- | :---: | :---: | :--- | :--- |
| `public.posts` | Yes | 4 | `id`, `slug` (UNIQUE), `title`, `excerpt`, `content`, `category`, `tags` (`TEXT`), `cover_image`, `cover_main_caption`, `cover_sub_caption`, `author`, `reading_time`, `featured`, `status`, `created_at`, `updated_at`. Indexes on `slug`, `status`, `category`. Timestamps populated (`2026-11-30`). | **VERIFIED** |
| `public.vehicles` | Yes | 12 | `id` (`TEXT` PK), `name`, `brand`, `category`, `top_speed` (`TEXT`), `acceleration` (`TEXT`), `handling` (`NUMERIC(3,1)`), `armor` (`NUMERIC(3,1)`), `price`, `description`, `spawn_location`, `cover_subtitle`, `badge`, `color`, `audio_preset`, `custom_audio_url`, `created_at`. Index on `category`. Note: `top_speed` and `acceleration` are stored as `TEXT` while frontend/API casts them with `Number(...)` (safe when numeric strings like `"204"` are stored, falls back if units like `"180 MPH"` are stored). | **PARTIALLY VERIFIED** |
| `public.cheats` | Yes | 5 | `id`, `name`, `effect`, `category`, `code_ps`, `code_xbox`, `code_pc`, `active`, `created_at`. Indexes on `category`, `active`. Note: `data/cheats.json` has `description`, `combo`, `warning` fields which have no dedicated columns in `public.cheats`; `lib/data.js` enriches them from local JSON fallback. | **PARTIALLY VERIFIED** |
| `public.admin_users` | Yes | 1 | `id`, `username` (UNIQUE), `password_hash`, `name`, `role`, `created_at`, `last_login`. Index on `username`. | **VERIFIED** |
| `public.subscribers` | Yes | 0 | `id`, `email` (UNIQUE), `source`, `status`, `created_at`. Index on `email`. | **VERIFIED** |
| `public.media` | Yes | 0 | `id`, `filename`, `url`, `file_size`, `mime_type`, `created_at`. No foreign keys to `posts`. | **VERIFIED** |
| `public.contact_submissions` | No | N/A | Missing from schema and Supabase (`PGRST205`). | **FAILED** |

- **Foreign Keys:** None defined across tables in `scripts/supabase-schema.sql` (standalone flat tables; no broken FK constraints detected).
- **Timestamps:** All `created_at` and `updated_at` timestamps observed on `posts`, `vehicles`, `cheats`, and `admin_users` are valid UTC ISO timestamps (`2026-11-30...`).

---

## 4. Admin Authentication Status

| Check | Status | Details |
| :--- | :--- | :--- |
| Password Hashing & Existing Account Compatibility | **VERIFIED** | [`lib/auth.js`](file:///d:/gta/lib/auth.js) uses `crypto.scryptSync(password, salt, 64)` (`salt:hash`) with `crypto.timingSafeEqual`. Existing `admin` user (`id: 1`) authenticated cleanly. |
| Admin Login (`POST /api/auth/login`) | **VERIFIED** | Verified live HTTP `200`, `success: true`, and `Set-Cookie: gta_admin_session=...; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` (`Secure` enabled when `NODE_ENV === 'production'`). |
| Session Creation & Validation (`GET /api/auth/me`) | **VERIFIED** | Unauthenticated returns `{ authenticated: false }`. Authenticated with `gta_admin_session` cookie returns HTTP `200`, `authenticated: true`, `user.username: "admin"`. HMAC-SHA256 JWT validated via `crypto.timingSafeEqual` and `exp` check. |
| Logout (`POST /api/auth/logout`) | **VERIFIED** | Returns HTTP `200` and clears `gta_admin_session` (`Max-Age=0`). |
| Protected Auth/Admin Endpoints | **VERIFIED** | Unauthenticated `GET /api/subscribers`, `DELETE /api/subscribers`, and `POST /api/auth/change-password` all returned HTTP `401`. Authenticated `GET /api/subscribers` returned HTTP `200`. `GET /api/db-test` enforces session check when `NODE_ENV === 'production'`. |
| Admin Write & Upload API Authorization | **FAILED** | **`POST /api/posts`, `DELETE /api/posts`, `POST /api/vehicles`, `DELETE /api/vehicles`, `POST /api/cheats`, `DELETE /api/cheats`, and `POST /api/upload` do NOT verify `gta_admin_session` or any auth token.** Confirmed via safe empty-body HTTP probes returning `400` validation errors instead of `401 Unauthorized`. Additionally, no Next.js `middleware.js` exists. |

---

## 5. Blog CRUD Status

| Check | Status | Details |
| :--- | :--- | :--- |
| Fetch Blog Posts (`GET /api/posts`, `/blog`) | **VERIFIED** | Live `GET /api/posts` returned `200` (`4` posts), `GET /api/posts?status=Published` returned `200` (`4`), `GET /api/posts?status=Draft` returned `200` (`0`), and `GET /blog` returned `200`. |
| Fetch Individual Articles (`/blog/[slug]`) | **VERIFIED** | `GET /blog/gta6-release-date-confirmed` returned `200`; nonexistent slug returned `404`. |
| Categories & Tags Filtering & Pagination | **VERIFIED** | Code inspection of [`app/blog/BlogClientPage.js`](file:///d:/gta/app/blog/BlogClientPage.js) and [`lib/posts.js`](file:///d:/gta/lib/posts.js) confirms category filtering, tag filtering, search, and 6-per-page pagination. |
| Slug Generation & Featured Images | **VERIFIED** | [`app/api/posts/route.js`](file:///d:/gta/app/api/posts/route.js) and [`components/admin/MediumArticleEditor.js`](file:///d:/gta/components/admin/MediumArticleEditor.js) auto-generate lowercase hyphenated slugs and persist `cover_image`, `cover_main_caption`, and `cover_sub_caption`. |
| Publish / Unpublish Controls | **PARTIALLY VERIFIED** | Backend (`lib/posts.js`, `/api/posts`) supports `status` (`Published` vs. `Draft`), and the Admin posts table displays status badges. However, `MediumArticleEditor.js` only exposes a `SAVE & PUBLISH` action and lacks a UI toggle to save as `Draft` or unpublish an existing article. |
| Create / Edit / Delete Live DB Write Tests | **NOT TESTED** | Per safety rules (*do not create, edit, or delete real production articles or delete DB records*, and no separate test Supabase database is configured), live DB mutations via `POST`/`DELETE /api/posts` were not executed against the production database. Code audit confirms `upsert(..., { onConflict: 'slug' })` and `delete().eq('slug', slug)` are implemented, though unauthenticated (see Section 4). |

---

## 6. Vehicles and Cheats Status

| Check | Status | Details |
| :--- | :--- | :--- |
| Vehicle Listing & Filtering (`/vehicles`, `GET /api/vehicles`) | **VERIFIED** | Live `GET /vehicles` and `GET /api/vehicles` returned HTTP `200` (`12` vehicles) from Supabase `public.vehicles`. Client-side search (name, brand, location, badge) and category pills (`Super`, `Muscle`, `Sports`, `Police & Emergency`, `SUVs`, `Bikes`, `Boats & Air`) are implemented in [`app/vehicles/VehiclesClientPage.js`](file:///d:/gta/app/vehicles/VehiclesClientPage.js). |
| Vehicle Details | **PARTIALLY VERIFIED** | Full vehicle specs (top speed, acceleration, handling, armor, price, spawn location, engine rev audio) render inline on `/vehicles` cards with `#id` anchors; no separate `/vehicles/[id]` detail page or detail modal exists. |
| Cheat Listing & Filtering (`/cheats`, `GET /api/cheats`) | **VERIFIED** | Live `GET /cheats` and `GET /api/cheats` returned HTTP `200` (`5` active cheats from Supabase `public.cheats`). Search, category filters, platform filters (`PS5`, `Xbox`, `PC`), and clipboard copy work in [`app/cheats/CheatsClientPage.js`](file:///d:/gta/app/cheats/CheatsClientPage.js). |
| Cheat Details & Pagination | **PARTIALLY VERIFIED** | Cheat details render on `/cheats` cards (enriched with `description`/`combo`/`warning` from `data/cheats.json` when missing in DB). Neither `/vehicles` nor `/cheats` implements pagination (all items render on a single page). |

---

## 7. Storage Status

| Check | Status | Details |
| :--- | :--- | :--- |
| Supabase Storage Implementation | **FAILED** | [`lib/storage.js`](file:///d:/gta/lib/storage.js) does **not** implement Supabase Storage (`supabase.storage`). It only supports Cloudinary REST, a remote Bluehost PHP/HTTP upload endpoint, Vercel Blob REST, and local filesystem fallback (`public/images/posts/`). |
| Supabase Storage Bucket & Permissions | **FAILED** | Live `supabase.storage.listBuckets()` returned `buckets: []` (no storage bucket exists in the Supabase project). |
| Vercel Filesystem Independence | **VERIFIED** | `lib/storage.js` explicitly blocks local disk writes when `process.env.VERCEL === '1'`, throwing `STORAGE_NOT_CONFIGURED` so [`app/api/upload/route.js`](file:///d:/gta/app/api/upload/route.js) returns HTTP `503`. However, because neither Cloudinary, Vercel Blob, Bluehost endpoint, nor Supabase Storage is configured in `.env.local`, **all admin image uploads will fail on Vercel** until a remote provider is configured. |
| File Type & Size Validation | **VERIFIED** | `app/api/upload/route.js` enforces a `5 MB` limit, blocks dangerous extensions (`.php`, `.exe`, `.svg`, `.html`, `.js`, etc.), and verifies binary magic bytes (`JPEG`, `PNG`, `WebP`, `AVIF`). |
| Image Upload / Retrieval / Deletion Authorization | **FAILED** | `POST /api/upload` lacks admin session verification (`verifySessionToken`), and no image deletion endpoint or bucket deletion authorization exists. |

---

## 8. RLS Security Status

| Check | Status | Details |
| :--- | :--- | :--- |
| RLS Enabled on Tables | **VERIFIED** | [`scripts/supabase-schema.sql`](file:///d:/gta/scripts/supabase-schema.sql#L123-L128) enables RLS on `posts`, `vehicles`, `cheats`, `admin_users`, `subscribers`, and `media`. |
| Protection of `admin_users`, `subscribers`, `media`, and `Draft` Posts | **FAILED** | `scripts/supabase-schema.sql` grants `ALL` privileges to `anon, authenticated, service_role` and creates permissive policies `FOR ALL TO anon, authenticated, service_role USING (true) WITH CHECK (true)`. Live read-only verification using `NEXT_PUBLIC_SUPABASE_ANON_KEY` confirmed **anonymous clients can read `public.admin_users` including `password_hash`** (`anonCanReadAdminUsers: true`, `anonCanReadPasswordHashColumn: true`), and can read/modify `subscribers`, `posts`, `vehicles`, `cheats`, and `media` directly via PostgREST. |
| Service-Role Key Browser Exposure | **VERIFIED** | `SUPABASE_SERVICE_ROLE_KEY` is not referenced in any client component (`'use client'`). However, it is currently unset in `.env.local`, forcing server API routes to rely on the public `anon` key. |

### Exact SQL Policies Required Before Production Launch

First, configure `SUPABASE_SERVICE_ROLE_KEY` on the server (so all Next.js server-side routes and admin operations use `service_role`, which bypasses RLS automatically), and replace the overly permissive policies in Supabase with least-privilege policies for `anon`:

```sql
-- 1. Revoke overly broad anon write privileges
REVOKE ALL ON TABLE public.admin_users, public.subscribers, public.posts, public.vehicles, public.cheats, public.media FROM anon;

-- Grant only required public read / public form-insert privileges to anon
GRANT SELECT ON TABLE public.posts, public.vehicles, public.cheats TO anon;
GRANT INSERT ON TABLE public.subscribers TO anon;

-- 2. Drop insecure permissive policies
DROP POLICY IF EXISTS "Admin users policy" ON public.admin_users;
DROP POLICY IF EXISTS "Subscribers policy" ON public.subscribers;
DROP POLICY IF EXISTS "Posts policy" ON public.posts;
DROP POLICY IF EXISTS "Vehicles policy" ON public.vehicles;
DROP POLICY IF EXISTS "Cheats policy" ON public.cheats;
DROP POLICY IF EXISTS "Media policy" ON public.media;

-- 3. Lock down admin_users and media completely from anon/authenticated
-- (Server routes using SUPABASE_SERVICE_ROLE_KEY bypass RLS)
CREATE POLICY "Deny anon admin_users" ON public.admin_users FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "Deny anon media" ON public.media FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- 4. Subscribers: allow public newsletter signup INSERT only; block SELECT/UPDATE/DELETE
CREATE POLICY "Public insert subscribers" ON public.subscribers FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Deny anon read/modify subscribers" ON public.subscribers FOR SELECT TO anon USING (false);

-- 5. Public read-only access for published posts, vehicles, and active cheats
CREATE POLICY "Public read published posts" ON public.posts FOR SELECT TO anon USING (LOWER(status) = 'published');
CREATE POLICY "Public read vehicles" ON public.vehicles FOR SELECT TO anon USING (true);
CREATE POLICY "Public read active cheats" ON public.cheats FOR SELECT TO anon USING (active = true);

-- 6. (If contact_submissions table is added) allow INSERT only for anon
-- CREATE POLICY "Public insert contact_submissions" ON public.contact_submissions FOR INSERT TO anon WITH CHECK (true);
```

---

## 9. Rate Limiting Status

| Check | Status | Details |
| :--- | :--- | :--- |
| Endpoint Coverage | **VERIFIED** | [`lib/rateLimit.js`](file:///d:/gta/lib/rateLimit.js) is enforced on `POST /api/auth/login` (`5` attempts / 15 min), `POST /api/contact` (`5` / hour), and `POST /api/subscribers` (`10` / hour). |
| Persistent Shared Storage (Upstash Redis) | **PARTIALLY VERIFIED** | Upstash Redis REST pipeline support (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) is implemented in `lib/rateLimit.js`, **but neither variable is configured in `.env.local`**. Without them, Vercel serverless functions fall back to a per-container in-memory `Map`, which does not share state across concurrent Lambdas or survive cold starts. |

---

## 10. Environment Variables (Names Only)

Scanned across `app/`, `components/`, `lib/`, and `scripts/` (values omitted):

| Variable Name | Requirement | Scope / Exposure | Vercel Environments |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Required** | Client-safe URL | Preview & Production |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Required** | Public/Publishable key | Preview & Production |
| `SUPABASE_SERVICE_ROLE_KEY` | **Required (for hardened RLS)** | **Server-only secret** | Preview & Production |
| `ADMIN_JWT_SECRET` | **Required in Production** | **Server-only secret** (`lib/auth.js` throws if missing in `NODE_ENV=production`) | Preview & Production |
| `NEXT_PUBLIC_BASE_URL` | **Required** | Canonical domain URL (should match Preview URL in Preview and custom domain in Production) | Preview & Production |
| `SUPABASE_URL` | Optional fallback | Server fallback for `NEXT_PUBLIC_SUPABASE_URL` | Optional |
| `SUPABASE_ANON_KEY` | Optional fallback | Server fallback for `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional |
| `UPSTASH_REDIS_REST_URL` | **Recommended (Required for distributed rate limit)** | Server-only | Preview & Production |
| `UPSTASH_REDIS_REST_TOKEN` | **Recommended (Required for distributed rate limit)** | **Server-only secret** | Preview & Production |
| `CLOUDINARY_CLOUD_NAME` | Optional (Storage Option 1) | Server/Config | Preview & Production (if using Cloudinary) |
| `CLOUDINARY_API_KEY` | Optional (Storage Option 1) | Server-only | Preview & Production (if using Cloudinary) |
| `CLOUDINARY_API_SECRET` | Optional (Storage Option 1) | **Server-only secret** | Preview & Production (if using Cloudinary) |
| `CLOUDINARY_FOLDER` | Optional (Storage Option 1) | Server config (defaults to `gta6-media`) | Preview & Production (if using Cloudinary) |
| `BLOB_READ_WRITE_TOKEN` | Optional (Storage Option 2) | **Server-only secret** | Preview & Production (if using Vercel Blob) |
| `BLUEHOST_UPLOAD_ENDPOINT` | Optional (Storage Option 3) | Server config | Preview & Production (if using Bluehost endpoint) |
| `STORAGE_SECRET` | Optional (Storage Option 3) | **Server-only secret** | Preview & Production (if using Bluehost endpoint) |
| `ADMIN_DEFAULT_PASSWORD` | Optional (Migration Script Only) | Local CLI only (`scripts/migrate-to-supabase.js`) | Do not set in Vercel |
| `VERCEL` | System-provided | Set automatically by Vercel (`1`) | Automatic |
| `NODE_ENV` | System-provided | Set automatically (`production` during build/prod) | Automatic |

---

## 11. Production Build Status

| Command | Status | Observed Output |
| :--- | :--- | :--- |
| `npm install` | **VERIFIED** | Exited `0` (`up to date, audited 529 packages in 18s`; npm audit reported 9 vulnerabilities: 3 moderate, 4 high, 2 critical). |
| `npm run build` | **VERIFIED** | Exited `0` (`next build` on Next.js `14.2.35` with `.env.local`). Compiled cleanly with zero lint/type/boundary errors: generated `24/24` static/SSG routes (`/`, `/about`, `/admin`, `/blog`, `/blog/[slug]` with 4 SSG slugs, `/characters`, `/cheats`, `/contact`, `/guides`, `/map`, `/news`, `/robots.txt`, `/rss.xml`, `/sitemap.xml`, `/vehicles`) and `11` dynamic (`ƒ`) API routes (`/api/auth/*`, `/api/cheats`, `/api/contact`, `/api/db-test`, `/api/posts`, `/api/subscribers`, `/api/upload`, `/api/vehicles`). |

Note: `/rss.xml` built as static `○`; if new posts are added in Supabase without redeploying, `/rss.xml` should export `dynamic = 'force-dynamic'` or `revalidate`.

---

## 12. Outstanding Issues (Prioritized)

1. **[CRITICAL – Security]** Add `verifySessionToken` authorization checks to `POST`/`DELETE` in [`app/api/posts/route.js`](file:///d:/gta/app/api/posts/route.js), [`app/api/vehicles/route.js`](file:///d:/gta/app/api/vehicles/route.js), [`app/api/cheats/route.js`](file:///d:/gta/app/api/cheats/route.js), and `POST` in [`app/api/upload/route.js`](file:///d:/gta/app/api/upload/route.js).
2. **[CRITICAL – Security]** Restrict Supabase RLS policies (Section 8) so `anon` cannot read `admin_users` (`password_hash`), `subscribers`, `media`, or `Draft` posts, and configure `SUPABASE_SERVICE_ROLE_KEY` on the server.
3. **[HIGH – Storage]** Implement Supabase Storage in [`lib/storage.js`](file:///d:/gta/lib/storage.js) and create a Supabase Storage bucket (or configure Cloudinary / Vercel Blob env vars) + authenticated delete support so `/admin` image uploads do not fail with HTTP `503` on Vercel.
4. **[MEDIUM – Data/Contact]** Create `public.contact_submissions` table if contact form messages should be persisted (currently [`app/api/contact/route.js`](file:///d:/gta/app/api/contact/route.js) only saves the email to `subscribers`).
5. **[MEDIUM – Domain & SEO]** Replace hardcoded `'https://gta6fanpage.com'` URLs in [`app/page.js`](file:///d:/gta/app/page.js), [`app/about/page.js`](file:///d:/gta/app/about/page.js), [`app/blog/page.js`](file:///d:/gta/app/blog/page.js), [`app/characters/page.js`](file:///d:/gta/app/characters/page.js), [`app/contact/page.js`](file:///d:/gta/app/contact/page.js), [`app/guides/page.js`](file:///d:/gta/app/guides/page.js), [`app/map/page.js`](file:///d:/gta/app/map/page.js), [`app/news/page.js`](file:///d:/gta/app/news/page.js), and [`app/rss.xml/route.js`](file:///d:/gta/app/rss.xml/route.js) with `process.env.NEXT_PUBLIC_BASE_URL` pointing to your newly registered domain.
6. **[MEDIUM – Rate Limiting]** Provision Upstash Redis and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for distributed serverless rate limiting.
7. **[LOW – CMS & Data Consistency]** Add a `Published` / `Draft` toggle in `MediumArticleEditor.js`, fix empty-table disk fallback in `lib/posts.js` / `app/api/posts/route.js`, verify whether extra cheat `"Spawn Buzzard"` in Supabase should remain, and commit pending Supabase migration files on `main`.

---

## 13. Vercel Deployment Requirements

Before deploying to Vercel Preview or Production (without deploying or altering DNS yet):

1. **Resolve Critical Issues #1–#3 above** (API route auth, Supabase RLS lockdown + `SUPABASE_SERVICE_ROLE_KEY`, and persistent storage provider).
2. **Set Environment Variables in Vercel** (for both Preview and Production):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_JWT_SECRET`
   - `NEXT_PUBLIC_BASE_URL` (your new GTA 6 domain in Production)
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`
   - Storage credentials (`CLOUDINARY_*`, `BLOB_READ_WRITE_TOKEN`, or Supabase Storage bucket setup)
3. **Commit & Push** the Supabase migration changes on `main` to `origin` (`https://github.com/kxrthan/gta6.git`).
