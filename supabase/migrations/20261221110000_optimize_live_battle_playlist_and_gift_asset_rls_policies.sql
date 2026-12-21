-- Optimize policy evaluation while preserving the existing access rules.
-- Wrap auth.uid() in a scalar subquery so PostgreSQL can evaluate it once
-- per statement instead of once per candidate row.
ALTER POLICY "battle invitations visible to participants"
  ON public.live_battle_invitations
  USING (
    (SELECT auth.uid()) = inviter_id
    OR (SELECT auth.uid()) = invitee_id
  );

-- The former ALL policy also granted owners SELECT access. That SELECT access
-- is already explicitly included in "playlists visible to their audience".
-- Replace ALL with equivalent write-only policies to avoid two permissive
-- authenticated SELECT policies without changing owner write permissions.
DROP POLICY "creators manage their own playlists"
  ON public.creator_playlists;

CREATE POLICY "creators insert their own playlists"
  ON public.creator_playlists
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "creators update their own playlists"
  ON public.creator_playlists
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "creators delete their own playlists"
  ON public.creator_playlists
  FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- Consolidate the two authenticated gift-assets SELECT policies. Their
-- original permissive policies were combined with OR, so this is equivalent.
DROP POLICY "admins can inspect gift studio assets"
  ON public.gift_assets;
DROP POLICY "published gift assets are readable"
  ON public.gift_assets;

CREATE POLICY "admins or published gift assets are readable"
  ON public.gift_assets
  FOR SELECT TO authenticated
  USING (public.is_tikora_admin() OR status = 'published');

-- Fail the migration if the expected policy shape was not established.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'live_battle_invitations'
      AND policyname = 'battle invitations visible to participants'
      AND qual LIKE '%SELECT auth.uid()%'
  ) THEN
    RAISE EXCEPTION 'Battle invitation policy was not optimized as expected';
  END IF;

  IF (
    SELECT count(*) FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'creator_playlists'
      AND roles @> ARRAY['authenticated']::name[]
      AND cmd = 'SELECT'
  ) <> 1 THEN
    RAISE EXCEPTION 'Creator playlist SELECT policy consolidation failed';
  END IF;

  IF (
    SELECT count(*) FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'gift_assets'
      AND roles @> ARRAY['authenticated']::name[]
      AND cmd = 'SELECT'
  ) <> 1 THEN
    RAISE EXCEPTION 'Gift asset SELECT policy consolidation failed';
  END IF;
END
$$;

-- This migration is intentionally shipped through reviewed migrations and CI.
