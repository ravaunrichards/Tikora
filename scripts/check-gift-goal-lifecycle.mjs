import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const migration = readFileSync(
  new URL('../supabase/migrations/20261216051011_022_live_goal_lifecycle_realtime.sql', import.meta.url),
  'utf8',
);
const activityMigration = readFileSync(
  new URL('../supabase/migrations/20261216051013_023_live_viewer_like_goal_progress.sql', import.meta.url),
  'utf8',
);

assert.match(app, /const title = giftGoalTitle\.trim\(\)/, 'the user-entered title must be saved');
assert.match(app, /set_tikora_live_goal/, 'goal creation and editing must use the atomic server RPC');
assert.match(app, /table: 'live_goals'[\s\S]*?filter: 'room_id=eq\.'/,
  'LIVE clients must subscribe to room goal changes');
assert.match(app, /update\(\{ status: 'cancelled' \}\)/, 'removing a goal must broadcast its lifecycle change');
assert.match(app, /\.in\('status', \['active', 'completed'\]\)/,
  'recently completed goals must remain visible after room state reload');
assert.match(app, /updatedGoal\.status !== 'active' && updatedGoal\.status !== 'completed'/,
  'Realtime updates must retain completed goals at their final progress value');

const serverProgressIncrements = app.match(/setGiftGoalProgress\(\(current\) => current \+ totalCost\)/g) ?? [];
assert.equal(serverProgressIncrements.length, 1,
  'only the offline preview may increment goal progress locally; server-backed progress comes from Realtime');

assert.match(migration, /live_goals_one_active_per_room_idx/,
  'the database must enforce one active goal per room');
assert.match(migration, /create or replace function public\.set_tikora_live_goal/,
  'the database must expose the atomic goal-save RPC');
assert.match(migration, /alter publication supabase_realtime add table public\.live_goals/,
  'goal lifecycle changes must be published through Supabase Realtime');

assert.match(activityMigration, /create table if not exists public\.live_goal_viewer_progress/,
  'Viewer goal counting must use a protected per-goal deduplication ledger');
assert.match(activityMigration, /after insert or update of last_heartbeat_at on public\.live_room_viewer_activity/,
  'real server viewer heartbeats must advance Viewer goals');
assert.match(activityMigration, /create trigger tikora_seed_live_goal_viewers[\s\S]*?after insert on public\.live_goals/,
  'active viewers must be included when a Viewer goal is created');
assert.match(activityMigration, /perform public\.advance_tikora_live_goal\(p_room_id, 'like', 1\)/,
  'every authenticated Like action must advance Like goals independently of Top Viewer point caps');
assert.match(activityMigration, /revoke all on public\.live_goal_viewer_progress from public, anon, authenticated/,
  'clients must not be able to manipulate the private Viewer goal deduplication ledger');

console.log('Verified Tikora LIVE Gift, Viewer and Like goal progress, title persistence, atomic single-active-goal saves and Realtime lifecycle wiring.');
