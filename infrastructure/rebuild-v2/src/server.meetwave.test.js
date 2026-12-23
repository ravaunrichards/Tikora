import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('./server.js', import.meta.url), 'utf8')
const start = source.indexOf('if(role==="api-gateway"&&req.method==="POST"&&url.pathname==="/v1/meetwave")')
const end = source.indexOf('if(role==="media"&&req.method==="GET"&&url.pathname==="/v1/music/search")', start)
const route = source.slice(start, end)

test('MeetWave gateway uses the canonical Tikora Supabase Edge Function', () => {
  assert.ok(start >= 0 && end > start, 'MeetWave route must exist')
  assert.match(route, /edge\("meetwave-api",auth\.authorization,payload,extraHeaders\)/)
  assert.doesNotMatch(route, /MEETWAVE_API_URL|MEETWAVE_SUPABASE_PUBLISHABLE_KEY/)
})

test('MeetWave gateway preserves the idempotency key while validating JSON', () => {
  assert.match(route, /idempotency-key/)
  assert.match(route, /Array\.isArray\(payload\)/)
  assert.match(source, /extraHeaders=\{\}/)
})
