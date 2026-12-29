-- Private media bucket and owner-scoped object access for Nightstream.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('nightstream-media','nightstream-media',false,524288000,array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false;

create policy "nightstream private media read" on storage.objects
for select to authenticated using (
 bucket_id='nightstream-media'
 and public.nightstream_has_access()
 and (
   public.nightstream_is_admin()
   or exists (
     select 1 from public.nightstream_media m
     where m.object_key=name
       and (m.owner_id=auth.uid() or (m.moderation_state='approved' and m.audience='public'))
   )
 )
);

create policy "nightstream media upload own prefix" on storage.objects
for insert to authenticated with check (
 bucket_id='nightstream-media'
 and public.nightstream_has_access()
 and (storage.foldername(name))[1]=auth.uid()::text
);

create policy "nightstream media update own prefix" on storage.objects
for update to authenticated using (
 bucket_id='nightstream-media'
 and public.nightstream_has_access()
 and (storage.foldername(name))[1]=auth.uid()::text
) with check (
 bucket_id='nightstream-media'
 and public.nightstream_has_access()
 and (storage.foldername(name))[1]=auth.uid()::text
);

create policy "nightstream media delete own prefix" on storage.objects
for delete to authenticated using (
 bucket_id='nightstream-media'
 and public.nightstream_has_access()
 and ((storage.foldername(name))[1]=auth.uid()::text or public.nightstream_is_admin())
);
