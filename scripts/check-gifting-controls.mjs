import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const app = read('src/App.tsx');
const migration = read('supabase/migrations/20261216051014_024_live_gifting_controls.sql');
const accessMigration = read('supabase/migrations/20261216051030_027_live_gifting_access_hardening.sql');
const packageJson = JSON.parse(read('package.json'));
const workflow = read('.github/workflows/ci.yml');

const checks = [
  ['migration adds default-on room gifting', /add column if not exists gifts_enabled boolean not null default true/i.test(migration)],
  ['migration creates per-account gifting preferences', /create table if not exists public\.tikora_gifting_preferences/i.test(migration)],
  ['gifting preferences constrain the sender policy', /sender_policy in \('everyone', 'followers'\)/i.test(migration)],
  ['account preferences have owner-only read access', /auth\.uid\(\) = user_id/i.test(migration)],
  ['account preference changes use an authenticated RPC', /create or replace function public\.set_tikora_gifting_preferences/i.test(migration) && /grant execute on function public\.set_tikora_gifting_preferences\(boolean, text\) to authenticated/i.test(migration)],
  ['room pause RPC checks the LIVE host', /Only the LIVE host can change gifting controls/i.test(migration) && /grant execute on function public\.set_tikora_live_gifting_enabled\(uuid, boolean\) to authenticated/i.test(migration)],
  ['gift send checks the room pause before wallet debit', migration.indexOf('The LIVE host has paused gifting in this room') > -1 && migration.indexOf('The LIVE host has paused gifting in this room') < migration.indexOf('update public.wallets')],
  ['gift sends lock the recipient setting while enforcing it', /from public\.tikora_gifting_preferences[\s\S]*for share/i.test(migration)],
  ['gift send enforces recipient opt-out before wallet debit', migration.indexOf('This creator is not accepting LIVE gifts') > -1 && migration.indexOf('This creator is not accepting LIVE gifts') < migration.indexOf('update public.wallets')],
  ['gift send enforces follower-only receipt before wallet debit', migration.indexOf('This creator only accepts LIVE gifts from followers') > -1 && migration.indexOf('This creator only accepts LIVE gifts from followers') < migration.indexOf('update public.wallets') && /follower_id = v_sender_id and followed_id = p_recipient_id/i.test(migration)],
  ['existing atomic gift RPC remains the transaction path', /create or replace function public\.send_gift\(/i.test(migration) && /insert into public\.gift_events/i.test(migration) && /insert into public\.wallet_transactions/i.test(migration)],
  ['gifting controls do not create a parallel wallet or gift ledger', !/create table if not exists public\.(wallets|gift_events|wallet_transactions)/i.test(migration)],
  ['account settings expose LIVE gift receipt controls', app.includes('Allow LIVE gifts') && app.includes('tikora-gift-sender-policy')],
  ['host UI exposes pause and resume controls', app.includes('Pause gifts') && app.includes('Resume gifts') && app.includes('set_tikora_live_gifting_enabled')],
  ['viewers receive room pause/resume changes in real time', app.includes('tikora-live-gifting-controls-') && /table: 'live_rooms'[\s\S]*gifts_enabled/.test(app) && /alter publication supabase_realtime add table public\.live_rooms/i.test(migration)],
  ['room gift button reflects host pause state', app.includes("activeRoom.giftsEnabled === false") && app.includes('Gifts paused')],
  ['account settings write to the server RPC', app.includes('set_tikora_gifting_preferences') && app.includes('tikora_gifting_preferences')],
  ['gifting control regression check is wired into npm scripts', packageJson.scripts['check:gifting-controls'] === 'node scripts/check-gifting-controls.mjs'],
  ['gifting control regression check is wired into pull-request CI', workflow.includes('npm run check:gifting-controls')],

  ['gift sender must have an active Tikora account', /not public\.is_tikora_account_active\(v_sender_id\)/i.test(accessMigration) && accessMigration.indexOf('not public.is_tikora_account_active(v_sender_id)') < accessMigration.indexOf('update public.wallets')],
  ['gift recipient must have an active Tikora account', /not public\.is_tikora_account_active\(p_recipient_id\)/i.test(accessMigration) && accessMigration.indexOf('not public.is_tikora_account_active(p_recipient_id)') < accessMigration.indexOf('update public.wallets')],
  ['gift send requires access to the selected LIVE room', /not public\.can_view_tikora_live_room\(p_room_id\)/i.test(accessMigration) && accessMigration.indexOf('not public.can_view_tikora_live_room(p_room_id)') < accessMigration.indexOf('update public.wallets')],
  ['gift quantity validation rejects NULL and out-of-range values', /p_quantity is null or p_quantity < 1 or p_quantity > 100/i.test(accessMigration)],
  ['parallel gift sends use a compatible shared room lock', /from public\.live_rooms[\s\S]*?for share/i.test(accessMigration) && !/from public\.live_rooms[\s\S]*?for update/i.test(accessMigration)],
  ['access hardening retains the existing atomic gift ledger', /insert into public\.gift_events/i.test(accessMigration) && /insert into public\.wallet_transactions/i.test(accessMigration) && /insert into public\.gift_combo_sessions/i.test(accessMigration) && /insert into public\.league_scores/i.test(accessMigration)],
  ['access hardening does not create a duplicate wallet, gift or earnings ledger', !/create table if not exists public\.(wallets|gift_events|wallet_transactions|creator_gift_earnings)/i.test(accessMigration)],

];

let failed = false;
for (const [label, passed] of checks) {
  if (passed) console.log('PASS ' + label);
  else {
    failed = true;
    console.error('FAIL ' + label);
  }
}

const migrationFiles = readdirSync(resolve(root, 'supabase/migrations')).filter((name) => name.endsWith('.sql'));
assert(migrationFiles.includes('20261216051014_024_live_gifting_controls.sql'), 'migration 024 must be present');
assert(migrationFiles.includes('20261216051030_027_live_gifting_access_hardening.sql'), 'migration 027 must be present');
assert.equal(migrationFiles.filter((name) => /gifting_controls/i.test(name)).length, 1, 'gifting controls must have one dedicated migration');
if (failed) process.exit(1);
console.log('Verified ' + checks.length + ' gifting-control invariants and one dedicated migration.');
