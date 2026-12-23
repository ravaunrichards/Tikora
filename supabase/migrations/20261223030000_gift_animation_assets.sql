-- Harden the existing administrator gift animation asset registry.
-- The base table and RPC were introduced by phase 9; do not recreate them.
begin;

alter table public.gift_assets
  add column if not exists updated_by uuid references public.profiles(id) on delete set null;

create index if not exists gift_assets_gift_status_idx
  on public.gift_assets(gift_id, status, updated_at desc);

create or replace function public.admin_save_gift_asset(
  p_id uuid,
  p_gift_id text,
  p_asset_type text,
  p_asset_url text,
  p_preview_url text,
  p_animation_config jsonb,
  p_status text
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_id uuid;
  v_gift_id text := nullif(trim(coalesce(p_gift_id, '')), '');
  v_asset_url text := nullif(trim(coalesce(p_asset_url, '')), '');
  v_preview_url text := nullif(trim(coalesce(p_preview_url, '')), '');
  v_config jsonb := coalesce(p_animation_config, '{}'::jsonb);
begin
  perform public.require_tikora_admin();

  if v_gift_id is null or not exists (
    select 1 from public.gifts where id = v_gift_id
  ) then
    raise exception 'Select a valid gift from the catalogue';
  end if;
  if p_asset_type not in ('2d', '3d', 'cinematic', 'fullscreen') then
    raise exception 'Unsupported gift asset type';
  end if;
  if v_asset_url is null or v_asset_url !~ '^https://[^[:space:]]+$' then
    raise exception 'Gift asset URL must be HTTPS';
  end if;
  if v_preview_url is not null and v_preview_url !~ '^https://[^[:space:]]+$' then
    raise exception 'Gift preview URL must be HTTPS';
  end if;
  if jsonb_typeof(v_config) <> 'object' or octet_length(v_config::text) > 20000 then
    raise exception 'Animation configuration must be a JSON object no larger than 20 KB';
  end if;
  if p_status not in ('draft', 'published', 'archived') then
    raise exception 'Unsupported gift asset publication status';
  end if;

  if p_id is null then
    insert into public.gift_assets(
      gift_id, asset_type, asset_url, preview_url, animation_config,
      status, created_by, updated_by
    )
    values (
      v_gift_id, p_asset_type, v_asset_url, v_preview_url, v_config,
      p_status, auth.uid(), auth.uid()
    )
    returning id into v_id;
  else
    update public.gift_assets
    set gift_id = v_gift_id,
        asset_type = p_asset_type,
        asset_url = v_asset_url,
        preview_url = v_preview_url,
        animation_config = v_config,
        status = p_status,
        updated_by = auth.uid(),
        updated_at = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'Gift animation asset not found'; end if;
  end if;

  insert into public.wallet_financial_audit(actor_user_id, action, details)
  values (
    auth.uid(),
    case when p_id is null then 'gift_asset_created' else 'gift_asset_updated' end,
    jsonb_build_object(
      'gift_asset_id', v_id,
      'gift_id', v_gift_id,
      'asset_type', p_asset_type,
      'status', p_status
    )
  );

  return v_id;
end;
$$;

revoke all on function public.admin_save_gift_asset(uuid, text, text, text, text, jsonb, text)
  from public, anon;
grant execute on function public.admin_save_gift_asset(uuid, text, text, text, text, jsonb, text)
  to authenticated;

commit;
