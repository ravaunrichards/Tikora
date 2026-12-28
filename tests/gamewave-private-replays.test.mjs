import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../supabase/migrations/235_GameWave_Private_Cloud_Replays.sql', import.meta.url), 'utf8');

test('GameWave replay metadata is host-owned and isolated from LIVE recordings', () => {
  assert.match(migration, /create table if not exists public\.gamewave_recordings/);
  assert.match(migration, /references public\.gamewave_rooms\(id\)/);
  assert.match(migration, /references auth\.users\(id\)/);
  assert.match(migration, /status text not null default 'uploading'/);
  assert.match(migration, /host_user_id = \(select auth\.uid\(\)\)/);
  assert.doesNotMatch(migration, /references public\.live_rooms/);
  assert.doesNotMatch(migration, /live_recordings/);
});

test('GameWave replay bucket is private, size-bounded and format constrained', () => {
  assert.match(migration, /'gamewave-replays',[\s\S]{0,160}'gamewave-replays',[\s\S]{0,40}false,[\s\S]{0,40}52428800/);
  assert.match(migration, /array\['video\/webm','video\/mp4'\]/);
  assert.match(migration, /storage_path = host_user_id::text \|\| '\/' \|\| id::text/);
});

test('only pending uploads can be written and ready files can be read by their owner', () => {
  assert.match(migration, /gamewave_replays_insert_owned_upload[\s\S]*?status = 'uploading'/);
  assert.match(migration, /gamewave_replays_update_owned_upload[\s\S]*?status = 'uploading'/);
  assert.match(migration, /gamewave_replays_select_owned_ready[\s\S]*?status = 'ready'/);
  assert.match(migration, /gamewave_replays_delete_owned[\s\S]*?storage\.foldername\(name\)/);
  assert.ok(migration.includes("public.gamewave_recordings"), "Replay table must be created in the public API schema");
});

