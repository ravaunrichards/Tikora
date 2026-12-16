import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const functionsRoot = join(process.cwd(), 'supabase/functions')
const workflowPath = join(process.cwd(), '.github/workflows/ci.yml')
const workflow = readFileSync(workflowPath, 'utf8')
const functionDirectories = readdirSync(functionsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== '_shared')
  .map((entry) => entry.name)
  .sort()

const missing = functionDirectories
  .map((name) => `supabase/functions/${name}/index.ts`)
  .filter((path) => !workflow.includes(path))

assert.equal(missing.length, 0,
  'Every Supabase Edge Function must be included in CI Deno checks. Missing: ' + missing.join(', '))
assert.ok(workflow.includes('supabase/functions/_shared/paypal.ts'),
  'Shared PayPal function code must be included in CI Deno checks.')

console.log(`Verified CI type-check coverage for all ${functionDirectories.length} Supabase Edge Functions and shared PayPal code.`)
