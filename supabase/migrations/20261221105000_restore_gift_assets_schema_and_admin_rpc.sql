-- Restore the production Gift Studio asset schema to the canonical migration history.
-- This table currently exists in production but was absent from clean local stacks.
CREATE TABLE IF NOT EXISTS public.gift_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gift_id text NOT NULL REFERENCES public.gifts(id) ON DELETE CASCADE,
  asset_type text NOT NULL CHECK (asset_type IN ('2d', '3d', 'cinematic', 'fullscreen')),
  asset_url text NOT NULL CHECK (asset_url ~ '^https://'),
  preview_url text CHECK (preview_url IS NULL OR preview_url ~ '^https://'),
  animation_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS gift_assets_gift_id_idx
  ON public.gift_assets(gift_id);
CREATE INDEX IF NOT EXISTS gift_assets_created_by_idx
  ON public.gift_assets(created_by);

ALTER TABLE public.gift_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.gift_assets FROM PUBLIC;
REVOKE ALL ON TABLE public.gift_assets FROM anon, authenticated;
GRANT SELECT ON TABLE public.gift_assets TO anon, authenticated;
GRANT ALL ON TABLE public.gift_assets TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'gift_assets'
      AND policyname = 'admins can inspect gift studio assets'
  ) THEN
    CREATE POLICY "admins can inspect gift studio assets"
      ON public.gift_assets
      FOR SELECT TO authenticated
      USING (public.is_tikora_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'gift_assets'
      AND policyname = 'published gift assets are readable'
  ) THEN
    CREATE POLICY "published gift assets are readable"
      ON public.gift_assets
      FOR SELECT TO authenticated
      USING (status = 'published');
  END IF;
END
$$;

-- Recreate the existing audited Admin Centre RPC, which is also absent from
-- the repository migration stack despite being present in production.
CREATE OR REPLACE FUNCTION public.admin_save_gift_asset(
  p_id uuid,
  p_gift_id text,
  p_asset_type text,
  p_asset_url text,
  p_preview_url text,
  p_animation_config jsonb,
  p_status text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
SET row_security TO 'off'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  PERFORM public.require_tikora_admin();

  IF p_asset_type NOT IN ('2d','3d','cinematic','fullscreen')
     OR p_status NOT IN ('draft','published','archived')
     OR p_asset_url IS NULL OR p_asset_url !~ '^https://'
     OR (p_preview_url IS NOT NULL AND p_preview_url !~ '^https://') THEN
    RAISE EXCEPTION 'Invalid gift asset configuration';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.gift_assets(
      gift_id, asset_type, asset_url, preview_url, animation_config, status, created_by
    ) VALUES (
      p_gift_id, p_asset_type, p_asset_url, p_preview_url,
      coalesce(p_animation_config, '{}'::jsonb), p_status, auth.uid()
    ) RETURNING id INTO v_id;
  ELSE
    UPDATE public.gift_assets
    SET gift_id = p_gift_id,
        asset_type = p_asset_type,
        asset_url = p_asset_url,
        preview_url = p_preview_url,
        animation_config = coalesce(p_animation_config, '{}'::jsonb),
        status = p_status,
        updated_at = now()
    WHERE id = p_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Gift asset was not found'; END IF;
  END IF;

  INSERT INTO public.wallet_financial_audit(actor_user_id, action, details)
  VALUES (auth.uid(), 'gift_asset_' || p_status,
    jsonb_build_object('gift_asset_id', v_id, 'gift_id', p_gift_id, 'asset_type', p_asset_type));
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_save_gift_asset(uuid,text,text,text,text,jsonb,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_gift_asset(uuid,text,text,text,text,jsonb,text)
  TO authenticated, service_role;

-- Assert the expected schema and admin RPC exist after the migration.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.gift_assets'::regclass
      AND conname = 'gift_assets_gift_id_fkey'
  ) THEN
    RAISE EXCEPTION 'gift_assets gift foreign key is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = 'public.admin_save_gift_asset(uuid,text,text,text,text,jsonb,text)'::regprocedure
  ) THEN
    RAISE EXCEPTION 'Admin gift asset RPC is missing';
  END IF;
END
$$;
