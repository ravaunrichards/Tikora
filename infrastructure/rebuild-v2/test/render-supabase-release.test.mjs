import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isProductionBackendRenderBuild,
  PRODUCTION_BACKEND_SERVICE_ID,
  SUPABASE_CLI_VERSION,
  validateFunctionManifest,
  REQUIRED_GAMEWAVE_MIGRATION,
  GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV,
  validateRequiredGameWaveMigration,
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

test('the production release requires the canonical GameWave permission migration before deployment', () => {
  assert.deepEqual(REQUIRED_GAMEWAVE_MIGRATION, {
    version: '20261228024000',
    file: '231_GameWave_Room_Media_Permissions.sql',
  })
  assert.deepEqual(
    validateRequiredGameWaveMigration([{ version: '20261228024000', file: '231_GameWave_Room_Media_Permissions.sql' }]),
    { version: '20261228024000', file: '231_GameWave_Room_Media_Permissions.sql' },
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([{ version: '20261228024000', file: 'wrong.sql' }]),
    /missing GameWave room media permissions migration/,
  )
  assert.throws(
    () => validateRequiredGameWaveMigration([{ version: '20261227230018', file: '230_Advanced_Settings_Privacy_Preferences.sql' }]),
    /missing GameWave room media permissions migration/,
  )
  assert.equal(GAMEWAVE_MIGRATION_RELEASE_VERSION_ENV, 'TIKORA_GAMEWAVE_MIGRATION_RELEASE_VERSION')
  assert.throws(
    () => validateRequiredGameWaveMigration(
      [{ version: '20261228024000', file: '231_GameWave_Room_Media_Permissions.sql' }],
      '20261228035000',
    ),
    /must equal the reviewed GameWave migration version/,
  )
})
