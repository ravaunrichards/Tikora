import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const migration = readFileSync('supabase/migrations/20261221009000_phase13_teams_rangers_streaks_achievements.sql', 'utf8')
const centre = readFileSync('src/Phase13CommunityCentre.tsx', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')

for (const table of ['tikora_community_teams','tikora_team_memberships','tikora_team_invitations','tikora_rangers_applications','tikora_rangers_memberships','tikora_streak_events','tikora_streaks','tikora_achievement_catalog','tikora_user_achievements','tikora_reward_ledger','tikora_team_competition_score_events']) {
  assert.match(migration, new RegExp('create table if not exists public\\.' + table + '\\b'), table + ' table is missing')
}
for (const rpc of ['tikora_create_community_team','tikora_invite_team_member','tikora_respond_team_invitation','tikora_leave_community_team','tikora_apply_rangers','tikora_record_streak_activity','tikora_refresh_team_achievement_progress','tikora_admin_review_rangers','tikora_admin_publish_rangers_rules','tikora_admin_record_team_score']) {
  assert.match(migration, new RegExp('function public\\.' + rpc + '\\b'), rpc + ' RPC is missing')
}
assert.match(migration, /tikora_streak_events[\\s\\S]*?on conflict do nothing[\\s\\S]*?get diagnostics v_inserted = row_count/i, 'streak activity must be idempotent')
assert.match(migration, /unique\\(competition_id,source_event_id\\)/i, 'competition score events must be idempotent')
assert.match(migration, /enabled boolean not null default false/i, 'Rangers programme must remain closed pending owner-approved rules')
assert.match(migration, /perform public\\.require_tikora_admin\\(\\)/i, 'admin RPCs must enforce admin authorization')
assert.match(centre, /tikora_create_community_team/, 'community UI must use the server-side team creation RPC')
assert.match(centre, /tikora_apply_rangers/, 'Rangers UI must use the server-side application RPC')
assert.match(centre, /Awaiting approved rules/, 'Rangers UI must disclose that rules are pending approval')
assert.match(app, /Phase13CommunityCentre/, 'Phase 13 centre must be routed in the app')
console.log('Phase 13 community teams, Rangers policy gate, streak integrity and achievement checks passed.')
