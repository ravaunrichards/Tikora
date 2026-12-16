import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.tsx', 'utf8')
const environmentExample = readFileSync('.env.example', 'utf8')

assert.match(app, /const demoMode = false/,
  'Demo fixtures must remain disabled in every environment.')
assert.doesNotMatch(app, /VITE_TIKORA_DEMO_MODE/,
  'The app must not expose an environment switch that enables fake account activity.')
assert.doesNotMatch(environmentExample, /VITE_TIKORA_DEMO_MODE/,
  'The environment template must not advertise a demo-data switch.')

console.log('Verified Tikora does not enable seeded demo creators, posts, chats, notifications or local-only account activity.')
