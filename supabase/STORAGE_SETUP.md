# Supabase Migrations & `blog-media` Storage Setup Guide

Follow these steps in order in your **Supabase Dashboard** before deploying to Vercel Preview or Production.

---

## 1. Review & Apply SQL Migrations

Open **Supabase Dashboard → SQL Editor → New Query** and run the migrations in order:

1. **`supabase/migrations/001_security_hardening.sql`**
   - Revokes broad `anon` / `authenticated` privileges on all public tables.
   - Removes permissive `USING (true)` policies.
   - Blocks anonymous/client reads on `admin_users`, `subscribers`, and `media`.
   - Restricts anonymous reads to `Published` posts, vehicles, and `active = true` cheats.

2. **`supabase/migrations/002_contact_submissions.sql`**
   - Creates `public.contact_submissions` (`id`, `name`, `email`, `category`, `subject`, `message`, `created_at`) with indexes and deny-all `anon`/`authenticated` RLS.

3. **`supabase/migrations/003_storage_blog_media.sql`**
   - Creates the `blog-media` storage bucket (`public = true`, `5 MB` max size, `image/jpeg`, `image/png`, `image/webp`, `image/avif`).
   - Allows public `SELECT` for serving article images while blocking direct `anon` / `authenticated` uploads, overwrites, and deletes (`storage.objects`).

---

## 2. Configure Server-Side Environment Variables

In **Supabase Dashboard → Project Settings → API**, copy your **`service_role`** secret key (never prefix it with `NEXT_PUBLIC_` and never commit it to Git):

- Local development (`.env.local`):
  ```env
  SUPABASE_SERVICE_ROLE_KEY=your_service_role_secret
  ```
- **Vercel → Project Settings → Environment Variables** (Preview & Production):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (Server-only secret)
  - `ADMIN_JWT_SECRET` (Server-only 64-char hex secret)
  - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (Required in production for distributed rate limiting)

---

## 3. Manual Bucket Verification (Optional Dashboard Check)

If you prefer verifying the bucket in the UI (**Supabase Dashboard → Storage**):
- Confirm bucket name is **`blog-media`**.
- **Public bucket:** Enabled (for public blog image URLs).
- **File size limit:** `5 MB` (`5242880` bytes).
- **Allowed MIME types:** `image/jpeg`, `image/png`, `image/webp`, `image/avif`.
- **Policies:** Public `SELECT` only; `INSERT`, `UPDATE`, `DELETE` denied for `anon` and `authenticated` (handled exclusively by `/api/upload` after verifying the `gta_admin_session` cookie).
