-- ============================================================================
-- Migration 001 (Minimal Safe Hardening): RLS & Privileges for Core 6 Tables
-- Project: GTA 6 Fan Hub
--
-- Scope:
--   Strictly targets ONLY:
--     public.admin_users, public.subscribers, public.media,
--     public.posts, public.vehicles, public.cheats
--   Does NOT modify other tables, routines, default privileges, or Storage.
--   Preserves all existing database records.
-- ============================================================================

BEGIN;

-- 1. Ensure RLS is enabled on the 6 target tables
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cheats ENABLE ROW LEVEL SECURITY;

-- 2. Revoke broad client privileges on the 6 target tables & their sequences
REVOKE ALL ON TABLE
  public.admin_users,
  public.subscribers,
  public.media,
  public.posts,
  public.vehicles,
  public.cheats
FROM anon, authenticated;

DO $$
DECLARE
  tbl TEXT;
  seq_name TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'public.admin_users',
    'public.subscribers',
    'public.media',
    'public.posts',
    'public.vehicles',
    'public.cheats'
  ]
  LOOP
    seq_name := pg_get_serial_sequence(tbl, 'id');
    IF seq_name IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM anon, authenticated', seq_name);
      EXECUTE format('GRANT ALL ON SEQUENCE %s TO service_role', seq_name);
    END IF;
  END LOOP;
END $$;

-- Keep full privileges for server-side service_role; allow SELECT only on public tables
GRANT ALL ON TABLE
  public.admin_users,
  public.subscribers,
  public.media,
  public.posts,
  public.vehicles,
  public.cheats
TO service_role;

GRANT SELECT ON TABLE
  public.posts,
  public.vehicles,
  public.cheats
TO anon, authenticated;

-- 3. Drop ALL existing policies on these 6 tables (including the 6 legacy
--    USING (true) policies from scripts/supabase-schema.sql)
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('admin_users', 'subscribers', 'media', 'posts', 'vehicles', 'cheats')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      pol.policyname,
      pol.schemaname,
      pol.tablename
    );
  END LOOP;
END $$;

-- 4. Block anon & authenticated on sensitive tables
CREATE POLICY "Deny anon and authenticated access to admin_users"
  ON public.admin_users
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY "Deny anon and authenticated access to subscribers"
  ON public.subscribers
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY "Deny anon and authenticated access to media"
  ON public.media
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- 5. Allow public SELECT only on published posts, vehicles, and active cheats
CREATE POLICY "Public read published posts only"
  ON public.posts
  FOR SELECT
  TO anon, authenticated
  USING (LOWER(COALESCE(status, '')) = 'published');

CREATE POLICY "Public read vehicles"
  ON public.vehicles
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read active cheats only"
  ON public.cheats
  FOR SELECT
  TO anon, authenticated
  USING (active IS TRUE);

COMMIT;
