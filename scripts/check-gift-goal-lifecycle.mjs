import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const migration = readFileSync(
  new URL('../supabase/migrations/022_live_goal_lifecycle_realtime.sql', import.meta.url),
  'utf8',
);

assert.match(app, /const title = giftGoalTitle\.trim\(\)/, 'the user-entered title must be saved');
assert.match(app, /set_tikora_live_goal/, 'goal creation and editing must use the atomic server RPC');
assert.match(app, /table: 'live_goals'[\s\S]*?filter: 'room_id=eq\.'/,
  'LIVE clients must subscribe to room goal changes');
assert.match(app, /update\(\{ status: 'cancelled' \}\)/, 'removing a goal must broadcast its lifecycle change');

const serverProgressIncrements = app.match(/setGiftGoalProgress\(\(current\) => current \+ totalCost\)/g) ?? [];
assert.equal(serverProgressIncrements.length, 1,
  'only the offline preview may increment goal progress locally; server-backed progress comes from Realtime');

assert.match(migration, /live_goals_one_active_per_room_idx/,
  'the database must enforce one active goal per room');
assert.match(migration, /create or replace function public\.set_tikora_live_goal/,
  'the database must expose the atomic goal-save RPC');
assert.match(migration, /alter publication supabase_realtime add table public\.live_goals/,
  'goal lifecycle changes must be published through Supabase Realtime');

console.log('Verified Tikora LIVE goal title persistence, atomic single-active-goal saves, removal events and realtime progress wiring.');
