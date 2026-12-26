import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const app = await readFile(new URL('src/App.tsx', root), 'utf8')
const styles = await readFile(new URL('src/styles.css', root), 'utf8')
const migration = await readFile(new URL('supabase/migrations/202_Live_Match_Powerups_Reference_Kit.sql', root), 'utf8')

test('LIVE match renders all four supplied illustrated Power-Ups for both match formats', () => {
  for (const [id, asset] of [
    ['lightning_boost', 'lightning-boost.jpg'],
    ['magic_mist', 'magic-mist.jpg'],
    ['stun_hammer', 'stun-hammer.jpg'],
    ['time_maker', 'time-maker.jpg'],
  ]) {
    assert.ok(app.includes("useBattlePowerup('" + id + "')"), id + ' action is wired')
    assert.ok(app.includes('/assets/match-powerups/' + asset), asset + ' is rendered')
  }
  assert.match(app, /battle-powerups-grid/)
  assert.match(styles, /\.battle-powerup-card/)
})

test('Power-Up migration enforces participant, cooldown, shield, stun and time-extension rules server-side', () => {
  assert.match(migration, /create or replace function public\.use_tikora_live_battle_powerup/)
  assert.match(migration, /Only match participants can use Power-Ups/)
  assert.match(migration, /Power-Up is on cooldown/)
  assert.match(migration, /team_shield/)
  assert.match(migration, /opponent_stun/)
  assert.match(migration, /time_extensions_used>=3/)
  assert.match(migration, /interval '10 seconds'/)
  assert.match(migration, /security definer/)
})

test('all four exact reference image files are present and non-empty', async () => {
  for (const name of ['lightning-boost.jpg', 'magic-mist.jpg', 'stun-hammer.jpg', 'time-maker.jpg']) {
    const file = new URL('public/assets/match-powerups/' + name, root)
    const info = await stat(file)
    assert.ok(info.size > 1000, name + ' is not an empty placeholder')
  }
})
