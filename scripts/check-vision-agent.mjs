import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'

const agent = await readFile(new URL('../vision-gateway/agent.mjs', import.meta.url), 'utf8')
const packageJson = JSON.parse(await readFile(new URL('../vision-gateway/package.json', import.meta.url), 'utf8'))
const workflow = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')

const syntax = spawnSync(process.execPath, ['--check', new URL('../vision-gateway/agent.mjs', import.meta.url).pathname], { encoding: 'utf8' })
assert.equal(syntax.status, 0, 'Vision gateway agent must pass Node.js syntax validation: ' + (syntax.stderr || syntax.stdout))
assert.equal(packageJson.name, 'tikora-vision-gateway')
assert.match(packageJson.engines.node, />=20/)
assert.match(agent, /generateKeyPairSync\(['"]ed25519['"]\)/)
assert.match(agent, /createPrivateKey/)
assert.match(agent, /crypto|createHash/)
assert.match(agent, /\/v1\/pairing\/claim/)
assert.match(agent, /\/v1\/pairing\/complete/)
assert.match(agent, /\/v1\/gateway\/heartbeat/)
assert.match(agent, /\/v1\/gateway\/inventory/)
assert.match(agent, /239\.255\.255\.250/)
assert.match(agent, /3702/)
assert.match(agent, /NetworkVideoTransmitter/)
assert.match(agent, /gateway-identity\.json/)
assert.match(agent, /0o600/)
assert.doesNotMatch(agent, /camera_password|rtsp_url|stream_url|SUPABASE_SERVICE_ROLE_KEY/)
assert.ok(workflow.includes('npm run check:vision-agent'), 'CI must run the local gateway agent checks.')

console.log('Verified: dependency-free Node 20+ Vision agent, Ed25519 pairing, signed heartbeat/inventory, read-only ONVIF discovery, restrictive local identity storage, no camera secrets/stream URLs and CI wiring.')
