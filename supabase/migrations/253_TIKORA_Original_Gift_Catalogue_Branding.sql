-- TIKORA original gift catalogue branding.
-- Preserves stable gift IDs, coin costs, tiers, active state, ordering, combo rules,
-- gift ledger history and wallet balances. Original source fields are backed up
-- before reference-hosted artwork and source URLs are detached from runtime rows.

create table if not exists public.tikora_gift_catalogue_branding_backup (
  gift_id text primary key,
  original_name text not null,
  original_image_url text,
  original_source_url text,
  original_catalogue_source text,
  original_source_updated_at date,
  original_animation_key text,
  preserved_at timestamptz not null default now()
);

alter table public.tikora_gift_catalogue_branding_backup add column if not exists original_animation_key text;
alter table public.tikora_gift_catalogue_branding_backup enable row level security;
revoke all on public.tikora_gift_catalogue_branding_backup from public, anon, authenticated;
grant all on public.tikora_gift_catalogue_branding_backup to service_role;

insert into public.tikora_gift_catalogue_branding_backup (
  gift_id, original_name, original_image_url, original_source_url,
  original_catalogue_source, original_source_updated_at, original_animation_key
)
select id, name, image_url, source_url, catalogue_source, source_updated_at, animation_key
from public.gifts
on conflict (gift_id) do nothing;

with adjectives as (
  select ARRAY['Aether','Aurora','Velvet','Radiant','Celestial','Ember','Crystal','Golden','Lunar','Solar','Mystic','Ethereal','Opal','Sapphire','Ruby','Emerald','Silver','Diamond','Regal','Majestic','Brilliant','Enchanted','Infinite','Starlit','Cosmic','Oceanic','Whispering','Glimmering','Dazzling','Noble','Eternal','Serene','Vivid','Dreaming','Luminous','Prismatic','Astral','Arcane','Royal','Phoenix','Ivory','Obsidian','Jade','Amber','Satin','Twilight','Dawnlit','Moonlit','Sunlit','Frosted','Mirrored','Sculpted','Velour','Crowned','Gilded','Hallowed','Tranquil','Wildfire','Skybound','Starborn','Horizon','Opaline','Radiant','Infinite']::text[] as words
), nouns as (
  select ARRAY['Bloom','Crown','Heart','Comet','Lantern','Feather','Star','Rose','Pearl','Phoenix','Prism','Voyage','Halo','Chalice','Scepter','Orchid','Dream','Echo','Petal','Emblem','Aurora','Wings','Beacon','Serenade','Treasure','Garden','Constellation','Compass','Flame','Dove','Cascade','Mirage','Melody','Crystal','Jewel','Medallion','Talisman','Vortex','Orbit','Symphony','Sanctuary','Monarch','Dragon','Leviathan','Voyager','Eclipse','Radiance','Gleam','Enigma','Oasis','Swan','Panther','Stallion','Tiger','Falcon','Lotus','Iris','Trophy','Crescent','Stardust','Sundial','Tempest','Meridian','Legacy']::text[] as words
), numbered as (
  select id, row_number() over (order by id collate "C")::integer as rn
  from public.gifts
  where active = true
), original_names as (
  select
    numbered.id,
    adjectives.words[((numbered.rn - 1) / array_length(nouns.words, 1)) % array_length(adjectives.words, 1) + 1]
      || ' ' ||
    nouns.words[((numbered.rn - 1) % array_length(nouns.words, 1)) + 1] as tikora_name
  from numbered
  cross join adjectives
  cross join nouns
), inactive_numbered as (
  select id, row_number() over (order by id collate "C")::integer as rn
  from public.gifts
  where active = false
), branded_names as (
  select id, tikora_name as new_name from original_names
  union all
  select id, 'TIKORA Archive Gift ' || lpad(rn::text, 3, '0') as new_name
  from inactive_numbered
)
update public.gifts as gift
set
  name = branded_names.new_name,
  image_url = null,
  source_url = null,
  catalogue_source = 'TIKORA_ORIGINAL',
  source_updated_at = null,
  animation_key = case
    when gift.coin_cost >= 10000 then 'tikora-cinematic'
    when gift.coin_cost >= 1000 then 'tikora-arrival'
    when gift.coin_cost >= 100 then 'tikora-burst'
    else 'tikora-spark'
  end
from branded_names
where gift.id = branded_names.id;

do $$
declare
  v_total bigint;
  v_unique_names bigint;
  v_unbranded bigint;
begin
  select count(*), count(distinct name),
         count(*) filter (where image_url is not null or source_url is not null)
  into v_total, v_unique_names, v_unbranded
  from public.gifts;

  if v_total <> v_unique_names then
    raise exception 'TIKORA gift branding expected unique names for every gift; rows %, unique names %', v_total, v_unique_names;
  end if;

  if v_unbranded <> 0 then
    raise exception 'TIKORA gift branding left % third-party image/source URLs attached', v_unbranded;
  end if;

  if (select count(*) from public.tikora_gift_catalogue_branding_backup) < v_total then
    raise exception 'Gift branding backup is incomplete';
  end if;
end;
$$;

comment on table public.tikora_gift_catalogue_branding_backup is
  'Service-role-only rollback evidence for the original gift names and external media references before TIKORA original branding.';
comment on column public.gifts.name is
  'Original TIKORA gift display name; stable gift IDs and coin costs remain unchanged.';
comment on column public.gifts.image_url is
  'Reserved for approved TIKORA-owned gift artwork. Third-party reference URLs are not served.';
comment on column public.gifts.source_url is
  'No third-party reference source URL is exposed by the production gift catalogue.';
comment on column public.gifts.animation_key is
  'Original TIKORA animation preset selected by coin price band; wallet and coin-cost rules are unchanged.';
comment on column public.gifts.catalogue_source is
  'TIKORA_ORIGINAL marks the independently branded catalogue; original reference metadata is retained in the restricted backup table.';
