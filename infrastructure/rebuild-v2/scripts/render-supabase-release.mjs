import { spawn } from 'node:child_process'
import { resolve4 } from 'node:dns/promises'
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
export const SUPABASE_DB_PASSWORD_ENV = 'SUPABASE_DB_PASSWORD'

export async function assertDirectDatabaseIpv4Available(hostname, lookupIpv4 = resolve4) {
  if (hostname !== 'db.' + PRODUCTION_SUPABASE_PROJECT_REF + '.supabase.co') return false
  try {
    const addresses = await lookupIpv4(hostname)
    if (Array.isArray(addresses) && addresses.length > 0) return true
  } catch {
    // Supabase direct endpoints are IPv6-only unless the project's IPv4 add-on is enabled.
  }
  throw new Error(
    'The TIKORA direct Supabase database endpoint has no IPv4 address. Render supports IPv4-only outbound connections; enable the Supabase IPv4 add-on for this project or use its shared Session Pooler URL. No database or function deployment was attempted.',
  )
}

export function resolveSupabaseDatabasePoolerUrl(env = process.env, options = {}) {
  // Explicit Session Pooler aliases take priority over generic/direct
  // variables, which may remain configured with stale URLs. Prefer the
  // Session Pooler (IPv4, port 5432) for persistent Render release/migration
  // jobs, then the generic server-side/VITE aliases and finally direct
  // aliases (which still undergo the IPv4 preflight).
  // Transaction Pooler aliases are intentionally excluded: port 6543 is not
  // suitable for this migration release path.
  const configuredValues = [
    // Explicit Session Pooler settings must take precedence over legacy
    // generic/direct variables, which may remain configured with stale URLs.
    env.SUPABASE_DB_POOLER_URL_SESSION,
    env.SUPABASE_DB_POOLER_URL_SESSION_POOLER,
    env.SUPABASE_DB_POOLER_URL_SESSIONS_POOLER,
    env.VITE_SUPABASE_DB_POOLER_URL_SESSION,
    env.VITE_SUPABASE_DB_POOLER_URL_SESSION_POOLER,
    env.VITE_SUPABASE_DB_POOLER_URL_SESSIONS_POOLER,
    env[SUPABASE_DB_POOLER_URL_ENV],
    env.VITE_SUPABASE_DB_POOLER_URL,
    env.SUPABASE_DB_POOLER_URL_DIRECT,
    env.VITE_SUPABASE_DB_POOLER_URL_DIRECT,
  ]
  const selectedEntry = configuredValues
    .map((value, index) => ({ value, key: [
      'SUPABASE_DB_POOLER_URL_SESSION',
      'SUPABASE_DB_POOLER_URL_SESSION_POOLER',
      'SUPABASE_DB_POOLER_URL_SESSIONS_POOLER',
      'VITE_SUPABASE_DB_POOLER_URL_SESSION',
      'VITE_SUPABASE_DB_POOLER_URL_SESSION_POOLER',
      'VITE_SUPABASE_DB_POOLER_URL_SESSIONS_POOLER',
      SUPABASE_DB_POOLER_URL_ENV,
      'VITE_SUPABASE_DB_POOLER_URL',
      'SUPABASE_DB_POOLER_URL_DIRECT',
      'VITE_SUPABASE_DB_POOLER_URL_DIRECT',
    ][index] }))
    .find(({ value }) => typeof value === 'string' && value.trim() !== '')
  const raw = selectedEntry?.value
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' (or the existing TIKORA *_SESSION_POOLER / *_SESSIONS_POOLER / *_DIRECT aliases)' +
      ' is required for Render production releases. Configure this project\'s direct database URL (with IPv4 add-on) or shared Session Pooler URL (port 5432). No database or function deployment was attempted.',
    )
  }

  const input = raw.trim()
  // Parse the PostgreSQL URI by its final user-info separator. Passwords can
  // contain reserved characters such as @, #, ?, /, and :; encode the password
  // without changing already-valid %XX escapes. Never log this value.
  const match = input.match(/^(postgres(?:ql)?:\/\/)([^:@/?#]+)(?::(.*))?@([^/?#]+)(\/[^?#]*)?(\?[^#]*)?$/i)
  if (!match) {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' must be a valid PostgreSQL database connection string. The URL could not be parsed safely; no credential values were logged and no database or function deployment was attempted.',
    )
  }
  const [, scheme, usernamePart, embeddedPasswordPart = '', hostPart, pathPart = '/postgres', queryPart = ''] = match
  // Allow the database password to be stored once as a dedicated Render secret.
  // This safely overrides any stale/incorrect password embedded in the saved URL.
  const hasPasswordOverride = Object.prototype.hasOwnProperty.call(options, 'passwordOverride')
  const separatePassword = hasPasswordOverride ? options.passwordOverride : env[SUPABASE_DB_PASSWORD_ENV]
  const hasSeparatePassword = typeof separatePassword === 'string' && separatePassword.length > 0
  const passwordPart = hasSeparatePassword ? separatePassword : embeddedPasswordPart
  // SUPABASE_DB_PASSWORD is a raw secret, not a URL component: encode every
  // reserved character, including literal percent-escape-looking text such
  // as "%40". Only preserve existing %XX escapes when the source is the
  // password component already embedded in a PostgreSQL URL.
  const encodedPassword = hasSeparatePassword && options.passwordEncoding !== 'preserve-percent-escapes'
    ? encodeURIComponent(passwordPart)
    : encodeURIComponent(passwordPart).replace(/%25([0-9a-f]{2})/gi, '%$1')
  const candidate = scheme + usernamePart + ':' + encodedPassword + '@' + hostPart + pathPart + queryPart
  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' must be a valid PostgreSQL database connection string. The URL could not be parsed safely; no credential values were logged and no database or function deployment was attempted.',
    )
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
  const validDirectHost = parsed.hostname === 'db.' + PRODUCTION_SUPABASE_PROJECT_REF + '.supabase.co'
  const validPoolerHost = parsed.hostname.endsWith('.pooler.supabase.com')
  const validHost = validDirectHost || validPoolerHost
  const validSessionPort = parsed.port === '5432'
  const validDatabase = parsed.pathname === '/postgres'
  const validDirectProjectUser = username === 'postgres'
  const validPoolerProjectUser = username === 'postgres.' + PRODUCTION_SUPABASE_PROJECT_REF
  const validProject = validDirectHost
    ? validDirectProjectUser
    : validPoolerHost && validPoolerProjectUser
  const failedChecks = [
    !validProtocol && 'protocol',
    !validHost && 'database_host',
    !validSessionPort && 'database_port',
    !validDatabase && 'database_name',
    !validProject && 'project_username',
    !parsed.password && 'password_missing',
    parsed.hash && 'unescaped_hash_character',
  ].filter(Boolean)

  if (failedChecks.length > 0) {
    throw new Error(
      SUPABASE_DB_POOLER_URL_ENV +
      ' failed safe preflight checks: ' + failedChecks.join(', ') +
      '. Selected setting: ' + (selectedEntry?.key || 'unknown') +
      '; parsed database path: ' + (parsed.pathname || '(empty)') +
      '. Expected this TIKORA project direct database endpoint or its shared Session Pooler (port 5432, database postgres). ' +
      'No connection-string values or credentials were logged; no database or function deployment was attempted.',
    )
  }

  return candidate
}

export function resolveSupabaseDatabasePoolerUrlCandidates(env = process.env) {
  const separatePassword = env[SUPABASE_DB_PASSWORD_ENV]
  const hasSeparatePassword = typeof separatePassword === 'string' && separatePassword.length > 0
  const candidates = []
  const addCandidate = (url, source) => {
    if (!candidates.some((candidate) => candidate.url === url)) candidates.push({ url, source })
  }

  if (hasSeparatePassword) {
    addCandidate(resolveSupabaseDatabasePoolerUrl(env, { passwordEncoding: 'raw' }), 'SUPABASE_DB_PASSWORD_RAW')

    const trimmedPassword = separatePassword.trim()
    if (trimmedPassword && trimmedPassword !== separatePassword) {
      addCandidate(resolveSupabaseDatabasePoolerUrl(env, { passwordOverride: trimmedPassword, passwordEncoding: 'raw' }), 'SUPABASE_DB_PASSWORD_TRIMMED')
    }

    const hasOuterQuotes = trimmedPassword.length >= 2 &&
      ((trimmedPassword.startsWith('"') && trimmedPassword.endsWith('"')) ||
       (trimmedPassword.startsWith("'") && trimmedPassword.endsWith("'")))
    if (hasOuterQuotes) {
      addCandidate(resolveSupabaseDatabasePoolerUrl(env, {
        passwordOverride: trimmedPassword.slice(1, -1),
        passwordEncoding: 'raw',
      }), 'SUPABASE_DB_PASSWORD_STRIPPED_QUOTES')
    }

    addCandidate(resolveSupabaseDatabasePoolerUrl(env, { passwordEncoding: 'preserve-percent-escapes' }), 'SUPABASE_DB_PASSWORD_URL_ENCODED')
  }

  const embeddedOnlyEnv = { ...env, [SUPABASE_DB_PASSWORD_ENV]: '' }
  try {
    addCandidate(resolveSupabaseDatabasePoolerUrl(embeddedOnlyEnv), 'SESSION_POOLER_URL_EMBEDDED')
  } catch (error) {
    if (!hasSeparatePassword || !String(error?.message || '').includes('password_missing')) throw error
  }

  return candidates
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

  const databaseCandidates = resolveSupabaseDatabasePoolerUrlCandidates()
  if (databaseCandidates.length === 0) throw new Error('No safe Supabase database credential candidates were available. No database or function deployment was attempted.')
  let databasePoolerUrl = databaseCandidates[0].url
  let databaseTarget = null
  const databasePooler = new URL(databasePoolerUrl)
  if (databasePooler.hostname === 'db.' + PRODUCTION_SUPABASE_PROJECT_REF + '.supabase.co') {
    await assertDirectDatabaseIpv4Available(databasePooler.hostname)
  }
  console.log(JSON.stringify({
    event: 'tikora_supabase_database_transport_selected',
    transport: databasePooler.hostname === 'db.' + PRODUCTION_SUPABASE_PROJECT_REF + '.supabase.co' ? 'direct' : 'session_pooler',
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

    const rawDatabasePassword = process.env[SUPABASE_DB_PASSWORD_ENV]
    const trimmedDatabasePassword = typeof rawDatabasePassword === 'string' ? rawDatabasePassword.trim() : ''
    const hasSurroundingQuotes = trimmedDatabasePassword.length >= 2 &&
      ((trimmedDatabasePassword.startsWith('"') && trimmedDatabasePassword.endsWith('"')) ||
       (trimmedDatabasePassword.startsWith("'") && trimmedDatabasePassword.endsWith("'")))
    console.log(JSON.stringify({
      event: 'tikora_supabase_database_credential_candidates_prepared',
      candidateSources: databaseCandidates.map((candidate) => candidate.source),
      secretHasOuterWhitespace: typeof rawDatabasePassword === 'string' && rawDatabasePassword !== trimmedDatabasePassword,
      secretHasSurroundingQuotes: hasSurroundingQuotes,
    }))
    console.log('Checking current production migration history before any database write.')
    let authenticatedCredentialSource = null
    let lastDatabaseConnectionError = null
    for (const candidate of databaseCandidates) {
      try {
        await run(cliPath, ['migration', 'list', '--remote=' + candidate.url], cliWorkdir)
        databasePoolerUrl = candidate.url
        databaseTarget = '--remote=' + candidate.url
        authenticatedCredentialSource = candidate.source
        break
      } catch (error) {
        console.warn(JSON.stringify({
          event: 'tikora_supabase_database_authentication_candidate_failed',
          credentialSource: candidate.source,
        }))
        lastDatabaseConnectionError = error
      }
    }
    if (!databaseTarget) throw lastDatabaseConnectionError || new Error('All safe Supabase database credential candidates failed. No database write was attempted.')
    console.log(JSON.stringify({
      event: 'tikora_supabase_database_authentication_succeeded',
      credentialSource: authenticatedCredentialSource,
    }))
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
