-- Enforce append-only repair audit privileges even when project default grants are permissive.
revoke all on table public.tikora_system_repair_events from service_role;
grant select, insert on table public.tikora_system_repair_events to service_role;
