# Tikora Short Drama

Short Drama is a native Tikora feature, not a separate platform or account system. It uses the existing Tikora Supabase session and appears in the main Tikora navigation with its own Short Drama icon.

## Included creator and viewer flows

- Discover published series and episodes.
- Filter episodes by series and play vertical video inline.
- Create a creator-owned series with title, synopsis and genre.
- Upload and publish MP4, WebM or MOV episodes up to 250 MB.
- Keep series and episode writes restricted to their authenticated creator.
- Keep the media bucket public for published playback while restricting uploads, updates and deletes to the authenticated owner's UUID folder.

## Supabase objects

- `public.short_drama_series`: creator-owned series metadata.
- `public.short_drama_episodes`: ordered episodes, video URL, optional thumbnail and duration.
- `short-drama-videos`: public playback bucket, 250 MB object limit, MP4/WebM/QuickTime allow-list.

RLS is enabled on both tables. Published content is readable; creators can manage only their own series and episodes. Episode writes additionally require ownership of the parent series. Storage write policies require the first folder segment to equal `auth.uid()`.

## Upload path

The client uploads to:

```text
<user-uuid>/<random-id>-<sanitized-filename>
```

The UI then stores the bucket's public URL in the episode row. If the metadata insert fails, remove the uploaded object to avoid orphaned public media before retrying.

## Release verification

Run `npm test` and `npm run build`. Confirm the `short_drama` migration is recorded in the dedicated Tikora Supabase project, the two tables have RLS enabled with two policies each, and the bucket has four scoped policies. Do not apply Tikora migrations to the separate Minglora Supabase project.
