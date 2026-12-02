-- ============================================================================
-- Migration 003: Supabase Storage Bucket (blog-media) & Scoped Object Policies
-- Project: GTA 6 Fan Hub
--
-- Assumptions:
--   1. Supabase Storage schema (`storage.buckets`, `storage.objects`) is already
--      initialized with RLS enabled by Supabase. (Do not run ALTER TABLE on
--      `storage.objects`, as `supabase_storage_admin` owns it.)
--   2. Server-side `/api/upload` uses `service_role` (BYPASSRLS) after verifying
--      the admin session cookie.
--   3. Other Storage buckets in the same Supabase project must remain unaffected.
--   4. Preserves all existing stored objects.
-- ============================================================================

BEGIN;

-- 1. Create or update the dedicated `blog-media` bucket (5 MB, image MIME types)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-media',
  'blog-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Drop only policies scoped to `blog-media` (never touch other buckets' policies)
DROP POLICY IF EXISTS "Public read blog-media objects" ON storage.objects;
DROP POLICY IF EXISTS "Deny anon/auth writes on blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Deny anon/auth updates on blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Deny anon/auth deletes on blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Restrict anon/auth inserts on blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Restrict anon/auth updates on blog-media" ON storage.objects;
DROP POLICY IF EXISTS "Restrict anon/auth deletes on blog-media" ON storage.objects;

-- 3. Permissive SELECT policy scoped strictly to `blog-media`
--    (Evaluates FALSE for other buckets, so other buckets are unaffected.)
CREATE POLICY "Public read blog-media objects"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'blog-media');

-- 4. RESTRICTIVE write/update/delete policies scoped strictly to `blog-media`
--    IMPORTANT: Using `AS RESTRICTIVE` ensures PostgreSQL ANDs this condition
--    with any permissive policies:
--      - For `blog-media`: `bucket_id IS DISTINCT FROM 'blog-media'` is FALSE -> DENIED.
--      - For any other bucket: it is TRUE -> no effect on other buckets' policies.
--    (Previously, permissive `WITH CHECK (bucket_id <> 'blog-media')` would have
--     granted write/delete permissions on all OTHER buckets via OR semantics.)
CREATE POLICY "Restrict anon/auth inserts on blog-media"
  ON storage.objects
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id IS DISTINCT FROM 'blog-media');

CREATE POLICY "Restrict anon/auth updates on blog-media"
  ON storage.objects
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (bucket_id IS DISTINCT FROM 'blog-media')
  WITH CHECK (bucket_id IS DISTINCT FROM 'blog-media');

CREATE POLICY "Restrict anon/auth deletes on blog-media"
  ON storage.objects
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (bucket_id IS DISTINCT FROM 'blog-media');

COMMIT;
