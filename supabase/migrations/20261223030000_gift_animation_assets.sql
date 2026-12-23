-- Administrator-managed gift animation assets.
-- Financial ledgers and gift coin charging remain unchanged.

begin;

create table if not exists public.gift_assets (
  id uuid primary key default gen_random_uuid(),
  gift_id text not null references public.gifts(id) on update cascade on delete restrict,
  asset_type text not null check (asset_type in ('2d', '3d', 'cinematic', 'fullscreen')),
  asset_url text not null check (asset_url ~ '^https://[^[:space:]]+$'),
  preview_url text check (preview_url is null or preview_url ~ '^https://[^[:space:]]+$'),
  animation_config jsonb not null default '{}'::jsonb
    check (jsonb_typeof(animation_config) = 'object'),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gift_assets_gift_status_idx
  on public.gift_assets(gift_id, status, updated_at desc);

alter table public.gift_assets enable row level security;
revoke all on public.gift_assets from public, anon, authenticated;
grant select on public.gift_assets to authenticated;

drop policy if exists "Tikora administrators can read gift animation assets" on public.gift_assets;
create policy "Tikora administrators can read gift animation assets"
on public.gift_assets for select to authenticated
using ((select public.is_tikora_admin()));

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
set row_security = off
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

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
  values (
    auth.uid(),
    case when p_id is null then 'gift_asset_created' else 'gift_asset_updated' end,
    null,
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
