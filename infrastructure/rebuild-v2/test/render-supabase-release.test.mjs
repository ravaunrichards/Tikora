import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isProductionBackendRenderBuild,
  assertDirectDatabaseIpv4Available,
  PRODUCTION_BACKEND_SERVICE_ID,
  SUPABASE_CLI_VERSION,
  validateFunctionManifest,
  REQUIRED_GAMEWAVE_MIGRATIONS,
  REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION,
  GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV,
  validateRequiredGameWaveMigration,
  resolveGameWaveMigrationReleaseVersion,
  SUPABASE_DB_POOLER_URL_ENV,
  resolveSupabaseDatabasePoolerUrl,
  sanitizeInstallEnvironment,
} from '../scripts/render-supabase-release.mjs'

test('the release hook runs only for the TIKORA production backend on main', () => {
  assert.equal(isProductionBackendRenderBuild({
    RENDER: 'true',
    RENDER_SERVICE_ID: PRODUCTION_BACKEND_SERVICE_ID,
    RENDER_SERVICE_TYPE: 'web',
    RENDER_GIT_BRANCH: 'main',
    IS_PULL_REQUEST: 'false',
  }), true)
})

test('the release hook skips local installs, other services and pull-request previews', () => {
  const baseline = {
    RENDER: 'true',
    RENDER_SERVICE_ID: PRODUCTION_BACKEND_SERVICE_ID,
    RENDER_SERVICE_TYPE: 'web',
    RENDER_GIT_BRANCH: 'main',
    IS_PULL_REQUEST: 'false',
  }
  assert.equal(isProductionBackendRenderBuild({}), false)
  assert.equal(isProductionBackendRenderBuild({ ...baseline, RENDER_SERVICE_ID: 'another-service' }), false)
  assert.equal(isProductionBackendRenderBuild({ ...baseline, RENDER_SERVICE_TYPE: 'static' }), false)
  assert.equal(isProductionBackendRenderBuild({ ...baseline, RENDER_GIT_BRANCH: 'feature/example' }), false)
  assert.equal(isProductionBackendRenderBuild({ ...baseline, IS_PULL_REQUEST: 'true' }), false)
})

test('the Edge Function manifest rejects empty, duplicate and unsafe entries', () => {
  assert.throws(() => validateFunctionManifest([]), /non-empty array/)
  assert.throws(() => validateFunctionManifest(['livekit-token', 'livekit-token']), /unique/)
  assert.throws(() => validateFunctionManifest(['../unsafe']), /Invalid or missing/)
})

test('the Supabase CLI is pinned for the isolated backend release workspace', () => {
  assert.equal(SUPABASE_CLI_VERSION, '3.6.0')
})

test('direct Supabase URLs are allowed only when an IPv4 address is available to Render', async () => {
  const host = 'db.wqakxkumflxptmhwktoz.supabase.co'
  assert.equal(await assertDirectDatabaseIpv4Available(host, async () => ['192.0.2.10']), true)
  assert.equal(await assertDirectDatabaseIpv4Available('aws-0-ca-central-1.pooler.supabase.com', async () => {
    throw new Error('lookup should not be called for pooler hosts')
  }), false)
  await assert.rejects(
    () => assertDirectDatabaseIpv4Available(host, async () => { throw new Error('ENODATA') }),
    /Render supports IPv4-only outbound connections; enable the Supabase IPv4 add-on/,
  )
})

test('Render production migrations accept this project\'s direct URL and IPv4 Session Pooler URL', () => {
  const poolerUrl = 'postgresql://postgres.wqakxkumflxptmhwktoz:encoded%21password@aws-0-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require'
  const directUrl = 'postgresql://postgres:encoded%21password@db.wqakxkumflxptmhwktoz.supabase.co:5432/postgres'
  assert.equal(SUPABASE_DB_POOLER_URL_ENV, 'SUPABASE_DB_POOLER_URL')
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    [SUPABASE_DB_POOLER_URL_ENV]: poolerUrl,
  }), poolerUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    [SUPABASE_DB_POOLER_URL_ENV]: directUrl,
  }), directUrl)
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    VITE_SUPABASE_DB_POOLER_URL: poolerUrl,
  }), poolerUrl, 'the existing backend Render key is accepted server-side')
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    [SUPABASE_DB_POOLER_URL_ENV]: directUrl,
    VITE_SUPABASE_DB_POOLER_URL: poolerUrl,
  }), directUrl, 'the canonical server-side key takes precedence when both are configured')
  assert.equal(resolveSupabaseDatabasePoolerUrl({
    [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres.wqakxkumflxptmhwktoz:pa@ss#word@aws-0-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require',
  }), 'postgresql://postgres.wqakxkumflxptmhwktoz:pa%40ss%23word@aws-0-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require')
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({}),
    /SUPABASE_DB_POOLER_URL \(or the existing TIKORA .* aliases\) is required/,
  )
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres:password@db.otherproject.supabase.co:5432/postgres',
    }),
    /failed safe preflight checks: database_host/,
  )
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres.otherproject:password@aws-0-us-east-1.pooler.supabase.com:5432/postgres',
    }),
    /failed safe preflight checks: project_username/,
  )
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres.%ZZ:password@aws-0-us-east-1.pooler.supabase.com:5432/postgres',
    }),
    /valid percent-encoded credentials/,
  )
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres.wqakxkumflxptmhwktoz:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres',
    }),
    /failed safe preflight checks: database_port/,
  )
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres.wrong-project:password@aws-0-us-east-1.pooler.supabase.com:5432/postgres',
    }),
    /failed safe preflight checks: project_username/,
  )
  assert.throws(
    () => resolveSupabaseDatabasePoolerUrl({
      [SUPABASE_DB_POOLER_URL_ENV]: 'postgresql://postgres.wqakxkumflxptmhwktoz@aws-0-us-east-1.pooler.supabase.com:5432/postgres',
    }),
    /failed safe preflight checks: password_missing/,
  )
})

test('npm install environment excludes the pooler URL and all deployment credentials', () => {
  const safe = sanitizeInstallEnvironment({
    RENDER: 'true',
    SUPABASE_DB_POOLER_URL: 'postgresql://secret',
    SUPABASE_ACCESS_TOKEN: 'access-token',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role',
    DATABASE_URL: 'postgresql://secret',
    NODE_ENV: 'production',
  })
  assert.equal(safe.RENDER, 'true')
  assert.equal(safe.NODE_ENV, 'production')
  assert.equal('SUPABASE_DB_POOLER_URL' in safe, false)
  assert.equal('SUPABASE_ACCESS_TOKEN' in safe, false)
  assert.equal('SUPABASE_SERVICE_ROLE_KEY' in safe, false)
  assert.equal('DATABASE_URL' in safe, false)
})

test('Render migration commands use the validated pooler while Edge Function deployment uses the project ref', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../scripts/render-supabase-release.mjs', import.meta.url), 'utf8')
  assert.match(source, /let databaseTarget = null/)
  assert.match(source, /for \(const candidate of databaseCandidates\)/)
  assert.match(source, /'migration', 'list', '--remote=' \+ candidate\.url/)
  assert.match(source, /databaseTarget = '--remote=' \+ candidate\.url/)
  assert.match(source, /credentialSource: authenticatedCredentialSource/)
  assert.match(source, /'db', 'push', '--dry-run', '--include-all', databaseTarget/)
  assert.match(source, /'functions', 'deploy', functionName,/)
  assert.match(source, /'--remote=' \+ PRODUCTION_SUPABASE_PROJECT_REF/)
  assert.doesNotMatch(source, /'migration', 'list', '--remote=' \+ PRODUCTION_SUPABASE_PROJECT_REF/)
})

test('the GameWave release version safely defaults to the reviewed latest migration', () => {
  assert.equal(resolveGameWaveMigrationReleaseVersion({}), REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION)
  assert.equal(resolveGameWaveMigrationReleaseVersion({
    [GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV]: '',
  }), REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION)
  assert.equal(resolveGameWaveMigrationReleaseVersion({
    [GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV]: ' 20261228070000 ',
  }), '20261228070000')
})

test('the production release requires all GameWave security and gifting migrations before deployment', () => {
  assert.deepEqual(REQUIRED_GAMEWAVE_MIGRATIONS, [
    { version: '20261228024000', file: '231_GameWave_Room_Media_Permissions.sql' },
    { version: '20261228035000', file: '232_GameWave_Room_Chat_And_Moderation.sql' },
    { version: '20261228050000', file: '233_GameWave_Guest_Permissions_Fail_Closed.sql' },
    { version: '20261228060000', file: '234_GameWave_Room_Gifting_Ledger.sql' },
    { version: '20261228070000', file: '235_GameWave_Private_Cloud_Replays.sql' },
  ])
  assert.equal(REQUIRED_GAMEWAVE_MIGRATION_RELEASE_VERSION, '20261228070000')
  const complete = REQUIRED_GAMEWAVE_MIGRATIONS.map((item) => ({ ...item }))
  assert.deepEqual(validateRequiredGameWaveMigration(complete), complete[4])
  assert.throws(
    () => validateRequiredGameWaveMigration(complete.slice(0, 3)),
    /missing required GameWave migration 20261228060000/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration(complete.slice(0, 4)),
    /missing required GameWave migration 20261228070000/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([{ ...complete[0], file: 'wrong.sql' }, ...complete.slice(1)]),
    /missing required GameWave migration 20261228024000/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([...complete.slice(0, 1), { ...complete[1], file: 'wrong.sql' }, ...complete.slice(2)]),
    /missing required GameWave migration 20261228035000/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([...complete.slice(0, 2), { ...complete[2], file: 'wrong.sql' }, complete[3]]),
    /missing required GameWave migration 20261228050000/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([...complete.slice(0, 3), { ...complete[3], file: 'wrong.sql' }]),
    /missing required GameWave migration 20261228060000/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([...complete.slice(0, 4), { ...complete[4], file: 'wrong.sql' }]),
    /missing required GameWave migration 20261228070000/,
  )
  assert.equal(GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV, 'TIKORA_GAMEWAVE_MIGRATION_RELEASE_VERSION')
  assert.throws(
    () => validateRequiredGameWaveMigration(complete, '20261228050000'),
    /must equal the reviewed latest GameWave migration version/,
  )
})

test('Nightstream production functions are allowlisted for the canonical Supabase release', async () => {
  const { readFile } = await import('node:fs/promises')
  const manifest = JSON.parse(await readFile(new URL('../../../supabase/functions/deploy-manifest.json', import.meta.url), 'utf8'))
  for (const name of ['nightstream-access', 'nightstream-age-assurance', 'nightstream-livekit-token', 'nightstream-room-control']) assert.ok(manifest.includes(name), name + ' must be allowlisted')
  assert.deepEqual(manifest, [...manifest].sort())
})


test('Nightstream owner admin moderation function is allowlisted for the canonical Supabase release', async () => {
  const { readFile } = await import('node:fs/promises')
  const manifest = JSON.parse(await readFile(new URL('../../../supabase/functions/deploy-manifest.json', import.meta.url), 'utf8'))
  assert.ok(manifest.includes('nightstream-admin-control'))
  assert.deepEqual(manifest, [...manifest].sort())
})
