import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const envPath = '.env.local'
const assetRoot = 'dist/assets'

function fail(message) {
  console.error('Production build configuration check failed: ' + message)
  process.exit(1)
}

let envText
try {
  envText = readFileSync(envPath, 'utf8')
} catch {
  fail('.env.local is missing. Copy the production .env.example before building.')
}

function readEnv(name) {
  const line = envText.split(/\r?\n/).find((entry) => entry.trim().startsWith(name + '='))
  if (!line) return ''
  return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')
}

const supabaseUrl = readEnv('VITE_SUPABASE_URL')
const publishableKey = readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || readEnv('VITE_SUPABASE_ANON_KEY')
const demoMode = readEnv('VITE_TIKORA_DEMO_MODE')

if (!/^https:\/\//i.test(supabaseUrl) || /placeholder|example|your[_-]/i.test(supabaseUrl)) {
  fail('VITE_SUPABASE_URL must be a real HTTPS Supabase project URL.')
}
if (!publishableKey || /placeholder|example|your[_-]|service_role|sb_secret_/i.test(publishableKey)) {
  fail('VITE_SUPABASE_PUBLISHABLE_KEY (or legacy VITE_SUPABASE_ANON_KEY) must contain a public/publishable key, never a service-role or secret key.')
}
if (demoMode !== 'false') {
  fail('VITE_TIKORA_DEMO_MODE must be explicitly false for production builds.')
}

function collectJavaScript(directory) {
  let files = []
  let entries
  try {
    entries = readdirSync(directory, { withFileTypes: true })
  } catch {
    fail('dist/assets is missing. Run the production build first.')
  }
  for (const entry of entries) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files = files.concat(collectJavaScript(path))
    else if (entry.isFile() && /\.m?js$/.test(entry.name)) files.push(path)
  }
  return files
}

const jsFiles = collectJavaScript(assetRoot)
if (!jsFiles.length) fail('No JavaScript assets were found in dist/assets.')
const bundle = jsFiles.map((path) => readFileSync(path, 'utf8')).join('\n')
if (!bundle.includes(supabaseUrl)) fail('The built JavaScript does not contain the configured Supabase project URL.')
if (!bundle.includes(publishableKey)) fail('The built JavaScript does not contain the configured public Supabase key.')

console.log('Verified: production bundle is wired to the configured Supabase project and local demo mode is disabled.')
