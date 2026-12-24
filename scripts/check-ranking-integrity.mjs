import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync(
  new URL('../supabase/migrations/20261223180002_180_Add_Ranking_Integrity_Evidence_Ledger.sql', import.meta.url),
  'utf8',
)

for (const fragment of [
  'create table if not exists public.tikora_ranking_integrity_events',
  'enable row level security',
  'revoke all on public.tikora_ranking_integrity_events from public, anon, authenticated',
  'grant select, insert, update on public.tikora_ranking_integrity_events to service_role',
  "coalesce(auth.role(), '') <> 'service_role'",
  'source_event_key',
  'pg_column_size(evidence) <= 8192',
  "review_status in ('pending', 'confirmed', 'dismissed', 'resolved')",
]) {
  assert.ok(migration.includes(fragment), `Ranking integrity migration is missing required safeguard: ${fragment}`)
}

assert.ok(
  migration.includes('does not itself penalize accounts or change rankings'),
  'Migration must explicitly document that integrity signals do not trigger automatic penalties.',
)

console.log('Ranking integrity migration safeguards verified.')
