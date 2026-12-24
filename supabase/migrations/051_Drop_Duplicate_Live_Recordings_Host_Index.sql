-- Remove the redundant duplicate index; keep live_recordings_host_created_idx.
-- Both indexes covered the same (host_id, created_at DESC) access path.
DROP INDEX IF EXISTS public.live_recordings_host_idx;
