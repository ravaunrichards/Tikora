import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadVerifiedMigrationSet } from '../../../scripts/migration-manifest.mjs'

export const PRODUCTION_BACKEND_SERVICE_ID = 'srv-dckcf13l550s73958iu0'
export const SUPABASE_CLI_VERSION = '3.6.0'
export const PRODUCTION_SUPABASE_PROJECT_REF = 'wqakxkumflxptmhwktoz'
export const REQUIRED_GAMEWAVE_MIGRATIONS = Object.freeze([
  Object.freeze({ version: '20261228024000', file: '231_GameWave_Room_Media_Permissions.sql' }),
  Object.freeze({ version: '20261228035000', file: '232_GameWave_Room_Chat_And_Moderation.sql' }),
  Object.freeze({ version: '20261228050000', file: '233_GameWave_Guest_Permissions_Fail_Closed.sql' }),
  Object.freeze({ version: '20261228060000', file: '234_GameWave_Room_Gifting_Ledger.sql' }),
  Object.freeze({ version: '20261228070000', file: '235_GameWave_Private_Cloud_Replays.sql' }),
])
export const REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION = '20261228070000'
export const GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV = 'TIKORA_GAMEWAVE_MIGRATION_RELEASE_VERSION'

export const SUPABASE_DB_POOLER_URL_ENV = 'SUPABASE_DB_POOLER_URL'

export function resolveSupabaseDatabasePoolerUrl(env = process.env) {
  const raw = env[SUPABASE_DB_POOLER_URL_ENV]
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' is required for Render production releases. Configure the IPv4-compatible Supabase Session Pooler connection string (port 5432). No database or function deployment was attempted.',
    )
  }

  const input = raw.trim()
  let candidate = input
  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    // Supabase passwords may contain URI-reserved characters. Recover only the
    // password portion (using the final @ as the user-info/host boundary),
    // percent-encode it, and never print or otherwise expose the credential.
    const match = candidate.match(/^(postgres(?:ql)?:\\/\\/)([^:@/?#]+):(.+)@([^/?#]+)(\\/[^?#]*)?(\\?[^#]*)?$/i)
    if (match) {
      const [, scheme, usernamePart, passwordPart, hostPart, pathPart = '/postgres', queryPart = ''] = match
      const encodedPassword = encodeURIComponent(passwordPart).replace(/%25([0-9a-f]{2})/gi, '%$1')
      candidate = scheme + usernamePart + ':' + encodedPassword + '@' + hostPart + pathPart + queryPart
      try {
        parsed = new URL(candidate)
      } catch {
        parsed = null
      }
    }
    if (!parsed) {
      throw new Error(
        SUPABASE_DB_POOLER_URL_ENV +
        ' must be a valid PostgreSQL Session Pooler connection string. The URL could not be parsed safely; no credential values were logged and no database or function deployment was attempted.',
      )
    }
  }

  // URL() can silently reinterpret raw @, #, or ? characters in a
  // password as URL delimiters instead of throwing. Detect that malformed
  // authority and safely rebuild the password segment before validation.
  if (!parsed.hostname.endsWith('.pooler.supabase.com') || parsed.hash) {
    const match = input.match(/^(postgres(?:ql)?:\\/\\/)([^:@/?#]+):(.+)@([^/?#]+)(\\/[^?#]*)?(\\?[^#]*)?$/i)
    if (match) {
      const [, scheme, usernamePart, passwordPart, hostPart, pathPart = '/postgres', queryPart = ''] = match
      const encodedPassword = encodeURIComponent(passwordPart).replace(/%25([0-9a-f]{2})/gi, '%$1')
      const normalized = scheme + usernamePart + ':' + encodedPassword + '@' + hostPart + pathPart + queryPart
      try {
        parsed = new URL(normalized)
        candidate = normalized
      } catch {
        // Keep the original parse result; the strict checks below will reject it.
      }
    }
  }

  let username
  try {
    username = decodeURIComponent(parsed.username)
  } catch {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' must use valid percent-encoded credentials. No database or function deployment was attempted.',
    )
  }
  const validProtocol = parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:'
  const validHost = parsed.hostname.endsWith('.pooler.supabase.com')
  const validSessionPort = parsed.port === '5432'
  const validDatabase = parsed.pathname === '/postgres'
  const validProject = username === 'postgres.' + PRODUCTION_SUPABASE_PROJECT_REF
  const failedChecks = [
    !validProtocol && 'protocol',
    !validHost && 'pooler_host',
    !validSessionPort && 'session_port',
    !validDatabase && 'database_name',
    !validProject && 'project_username',
    !parsed.password && 'password_missing',
    parsed.hash && 'unescaped_hash_character',
  ].filter(Boolean)

  if (failedChecks.length > 0) {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' failed safe preflight checks: ' + failedChecks.join(', ') +
      '. Expected this TIKORA project on the Supabase shared Session Pooler (port 5432, database postgres). ' +
      'No connection-string values were logged; no database or function deployment was attempted.',
    )
  }

  return raw.trim()
}

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const serviceRoot = resolve(scriptDirectory, '..')
const repositoryRoot = resolve(serviceRoot, '../..')
const migrationMaterializer = join(repositoryRoot, 'scripts', 'materialize-supabase-migrations.mjs')
const functionRoot = join(repositoryRoot, 'supabase', 'functions')

export function isProductionBackendRenderBuild(env = process.env) {
  return env.RENDER === 'true' &&
    env.RENDER_SERVICE_ID === PRODUCTION_BACKEND_SERVICE_ID &&
    env.RENDER_SERVICE_TYPE === 'web' &&
    env.RENDER_GIT_BRANCH === 'main' &&
    env.IS_PULL_REQUEST !== 'true'
}

export function resolveGameWaveMigrationReleaseVersion(env = process.env) {
  return env[GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV]?.trim() || REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION
}

export function validateRequiredGameWaveMigration(entries, configuredVersion = REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION) {
  if (configuredVersion !== REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION) {
    throw new Error(
      'TIKORA_GAMEWAVE_MIGRATION_RELEASE_VERSION must equal the reviewed latest GameWave migration version ' +
      REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION + '. No production deployment was attempted.',
    )
  }
  if (!Array.isArray(entries)) throw new TypeError('The verified migration entries must be an array.')
  const resolved = []
  for (const required of REQUIRED_GAMEWAVE_MIGRATIONS) {
    const entry = entries.find((item) => item?.version === required.version)
    if (!entry || entry.file !== required.file) {
      throw new Error(
        'The canonical TIKORA migration manifest is missing required GameWave migration ' +
        required.version + ' (' + required.file + '). No production deployment was attempted.',
      )
    }
    resolved.push(entry)
  }
  return resolved.at(-1)
}

export function validateFunctionManifest(names, root = functionRoot) {
  if (!Array.isArray(names) || names.length === 0 || new Set(names).size !== names.length) {
    throw new Error('The Edge Function deploy manifest must be a non-empty array of unique function names.')
  }

  for (const name of names) {
    if (typeof name !== 'string' || !/^[a-z0-9-]+$/.test(name) ||
        !existsSync(join(root, name, 'index.ts'))) {
      throw new Error('Invalid or missing Edge Function source: ' + String(name))
    }
  }
  return names
}

function run(command, args, cwd, baseEnv = process.env) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...baseEnv, CI: 'true' },
      stdio: 'inherit',
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolvePromise()
      else reject(new Error(command + ' exited unsuccessfully (code=' + code + ', signal=' + (signal || 'none') + ').'))
    })
  })
}

export function sanitizeInstallEnvironment(env = process.env) {
  const installEnv = { ...env }
  for (const key of Object.keys(installEnv)) {
    if (/(TOKEN|SECRET|PASSWORD|PRIVATE|CREDENTIAL|API_KEY|CLIENT_KEY|SERVICE_ROLE|DATABASE_URL|DB_URL|POOLER)/i.test(key)) {
      delete installEnv[key]
    }
  }
  return installEnv
}

export const EDGE_FUNCTION_DEPLOY_MAX_ATTEMPTS = 3

export async function retryTransientOperation(
  operation,
  { maxAttempts = EDGE_FUNCTION_DEPLOY_MAX_ATTEMPTS, delay = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms)) } = {},
) {
  if (typeof operation !== 'function') throw new TypeError('Retry operation must be a function.')
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new RangeError('Retry attempts must be a positive integer.')

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation()
    } catch (error) {
      if (attempt === maxAttempts) throw error
      const delayMs = attempt * 2000
      console.warn(
        'Supabase Edge Function deployment attempt ' + attempt + ' failed; retrying in ' +
        delayMs + 'ms (attempt ' + (attempt + 1) + ' of ' + maxAttempts + ').',
      )
      await delay(delayMs)
    }
  }
}

export async function runWithRetry(command, args, cwd, baseEnv = process.env) {
  return retryTransientOperation(() => run(command, args, cwd, baseEnv))
}

async function main() {
  if (!isProductionBackendRenderBuild()) {
    console.log('Skipping Supabase release: this is not the production TIKORA Backend Render build for main.')
    return
  }

  const accessToken = process.env.SUPABASE_ACCESS_TOKEN
  if (typeof accessToken !== 'string' || accessToken.trim() === '') {
    throw new Error('SUPABASE_ACCESS_TOKEN is missing from the TIKORA Backend Render service environment. No database or function deployment was attempted.')
  }

  const databasePoolerUrl = resolveSupabaseDatabasePoolerUrl()
  const databaseTarget = '--remote=' + databasePoolerUrl
  const databasePooler = new URL(databasePoolerUrl)
  console.log(JSON.stringify({
    event: 'tikora_supabase_database_transport_selected',
    transport: 'session_pooler',
    host: databasePooler.hostname,
    port: databasePooler.port,
  }))

  const { entries } = await loadVerifiedMigrationSet()
  const configuredGameWaveMigrationVersion =
    resolveGameWaveMigrationReleaseVersion()
  const requiredGameWaveMigration = validateRequiredGameWaveMigration(entries, configuredGameWaveMigrationVersion)
  console.log(JSON.stringify({
    event: 'tikora_gamewave_migration_preflight_passed',
    version: requiredGameWaveMigration.version,
    file: requiredGameWaveMigration.file,
    releaseVersionConfigured: Boolean(process.env[GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV]),
  }))
  const manifestPath = join(functionRoot, 'deploy-manifest.json')
  const functionNames = validateFunctionManifest(JSON.parse(await readFile(manifestPath, 'utf8')))

  const temporaryRoot = await mkdtemp(join(tmpdir(), 'tikora-supabase-release-'))
  const cliRoot = join(temporaryRoot, 'cli')
  const cliPath = join(cliRoot, 'node_modules', '.bin', process.platform === 'win32' ? 'supabase.cmd' : 'supabase')
  const cliWorkdir = join(temporaryRoot, 'project')

  try {
    await mkdir(cliRoot, { recursive: true })
    console.log('Installing pinned Supabase CLI into the temporary release workspace without exposing service secrets to npm scripts.')
    const installEnv = sanitizeInstallEnvironment(process.env)
    await run('npm', ['install', '--prefix', cliRoot, '--no-save', '--no-package-lock', '--no-audit', '--no-fund', 'supabase@' + SUPABASE_CLI_VERSION], repositoryRoot, installEnv)
    if (!existsSync(cliPath)) throw new Error('Pinned Supabase CLI binary was not installed into the temporary release workspace.')

    console.log(JSON.stringify({
      event: 'tikora_supabase_release_started',
      service: 'tikora-backend-v2-tgs5',
      gitCommit: process.env.RENDER_GIT_COMMIT || null,
      projectRef: PRODUCTION_SUPABASE_PROJECT_REF,
      migrationsVerified: entries.length,
      edgeFunctionsApproved: functionNames.length,
    }))

    await run(process.execPath, [migrationMaterializer, '--out', cliWorkdir], repositoryRoot)
    await run(cliPath, ['--version'], cliWorkdir)

    console.log('Checking current production migration history before any database write.')
    await run(cliPath, ['migration', 'list', databaseTarget], cliWorkdir)
    await run(cliPath, ['db', 'push', '--dry-run', '--include-all', databaseTarget], cliWorkdir)

    console.log('Applying only the manifest-verified migrations missing from production history.')
    await run(cliPath, ['db', 'push', '--include-all', databaseTarget, '--yes'], cliWorkdir)
    await run(cliPath, ['migration', 'list', databaseTarget], cliWorkdir)
    await run(cliPath, ['db', 'push', '--dry-run', '--include-all', databaseTarget], cliWorkdir)

    for (const functionName of functionNames) {
      console.log('Deploying approved Supabase Edge Function: ' + functionName)
      await runWithRetry(cliPath, [
        'functions', 'deploy', functionName,
        '--remote=' + PRODUCTION_SUPABASE_PROJECT_REF,
        '--use-api',
        '--yes',
      ], repositoryRoot)
    }

    console.log(JSON.stringify({
      event: 'tikora_supabase_release_completed',
      projectRef: PRODUCTION_SUPABASE_PROJECT_REF,
      migrationsVerified: entries.length,
      edgeFunctionsDeployed: functionNames.length,
    }))
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('TIKORA Supabase release failed: ' + (error?.message || 'unknown error'))
    process.exitCode = 1
  })
}
