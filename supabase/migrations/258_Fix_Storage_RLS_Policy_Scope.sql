-- Fix restrictive Lead Broadcast storage policies leaking across every Storage bucket.
--
-- PostgreSQL applies RESTRICTIVE policies to every matching command on
-- storage.objects. The previous predicates required bucket_id = 'lead-broadcast-media',
-- which unintentionally denied authenticated operations on tikora-media and
-- every other bucket. The corresponding PERMISSIVE Lead Broadcast policies
-- already enforce the same bucket and owner-prefix checks, so keep those and
-- remove only the redundant RESTRICTIVE policies.
--
-- RLS remains enabled. No broad or public access is granted.

DROP POLICY IF EXISTS lead_broadcast_media_restrict_insert ON storage.objects;
DROP POLICY IF EXISTS lead_broadcast_media_restrict_select ON storage.objects;
DROP POLICY IF EXISTS lead_broadcast_media_restrict_update ON storage.objects;
DROP POLICY IF EXISTS lead_broadcast_media_restrict_delete ON storage.objects;
