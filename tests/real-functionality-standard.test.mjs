import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const root = process.cwd()
const checker = path.join(root, 'scripts/check-real-functionality-standard.mjs')

test('the repository acceptance ledger passes structural validation', () => {
  const result = spawnSync(process.execPath, [checker], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)
})

test('release readiness rejects workspaces that have not been verified', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tikora-standard-'))
  try {
    const manifestPath = path.join(directory, 'manifest.json')
    const manifest = {
      schemaVersion: 1,
      standard: 'TIKORA REAL-WORLD FUNCTIONALITY, DEVICE RESOURCE INTEGRATION & ZERO-DEAD-FEATURE STANDARD',
      policy: 'docs/TIKORA_REAL_WORLD_FUNCTIONALITY_STANDARD.md',
      evidenceCategories: ['ui-navigation-interaction'],
      deploymentControls: [{
        serviceName: 'fixture-render-service',
        currentAutoDeploy: 'checksPass',
        requiredAutoDeploy: 'checksPass',
        configurationStatus: 'configured'
      }],
      workspaces: [{
        id: 'fixture',
        name: 'Fixture',
        repositoryScope: 'test fixture',
        status: 'audit-required',
        requiredEvidence: ['ui-navigation-interaction'],
        evidence: {}
      }]
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    const result = spawnSync(process.execPath, [checker, '--manifest', manifestPath, '--release-gate'], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /release blocked/i)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('verified workspaces require evidence tied to the exact commit and an inspectable run', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tikora-standard-'))
  try {
    const manifestPath = path.join(directory, 'manifest.json')
    const manifest = {
      schemaVersion: 1,
      standard: 'TIKORA REAL-WORLD FUNCTIONALITY, DEVICE RESOURCE INTEGRATION & ZERO-DEAD-FEATURE STANDARD',
      policy: 'docs/TIKORA_REAL_WORLD_FUNCTIONALITY_STANDARD.md',
      evidenceCategories: ['ui-navigation-interaction'],
      deploymentControls: [{
        serviceName: 'fixture-render-service',
        currentAutoDeploy: 'checksPass',
        requiredAutoDeploy: 'checksPass',
        configurationStatus: 'configured'
      }],
      workspaces: [{
        id: 'fixture',
        name: 'Fixture',
        repositoryScope: 'test fixture',
        status: 'verified',
        requiredEvidence: ['ui-navigation-interaction'],
        evidence: {
          'ui-navigation-interaction': {
            result: 'pass',
            testId: 'fixture.user-journey',
            commitSha: '0123456789abcdef0123456789abcdef01234567',
            evidenceUrl: 'https://github.com/example/repo/actions/runs/123'
          }
        }
      }]
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    const result = spawnSync(process.execPath, [checker, '--manifest', manifestPath, '--release-gate'], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr || result.stdout)
    assert.match(result.stdout, /PASSED/)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('a verified workspace without commit-linked evidence cannot pass release readiness', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tikora-standard-'))
  try {
    const manifestPath = path.join(directory, 'manifest.json')
    const manifest = {
      schemaVersion: 1,
      standard: 'TIKORA REAL-WORLD FUNCTIONALITY, DEVICE RESOURCE INTEGRATION & ZERO-DEAD-FEATURE STANDARD',
      policy: 'docs/TIKORA_REAL_WORLD_FUNCTIONALITY_STANDARD.md',
      evidenceCategories: ['backend-api-database'],
      workspaces: [{
        id: 'fixture',
        name: 'Fixture',
        repositoryScope: 'test fixture',
        status: 'verified',
        requiredEvidence: ['backend-api-database'],
        evidence: {}
      }]
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    const result = spawnSync(process.execPath, [checker, '--manifest', manifestPath, '--release-gate'], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /requires evidence/i)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})


test('verified workspaces accept SHA-256 Git commit IDs', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tikora-standard-'))
  try {
    const manifestPath = path.join(directory, 'manifest.json')
    const manifest = {
      schemaVersion: 1,
      standard: 'TIKORA REAL-WORLD FUNCTIONALITY, DEVICE RESOURCE INTEGRATION & ZERO-DEAD-FEATURE STANDARD',
      policy: 'docs/TIKORA_REAL_WORLD_FUNCTIONALITY_STANDARD.md',
      evidenceCategories: ['android-browser-compatibility'],
      deploymentControls: [{
        serviceName: 'fixture-render-service',
        currentAutoDeploy: 'checksPass',
        requiredAutoDeploy: 'checksPass',
        configurationStatus: 'configured'
      }],
      workspaces: [{
        id: 'android-fixture',
        name: 'Android fixture',
        repositoryScope: 'SHA-256 Git repository',
        status: 'verified',
        requiredEvidence: ['android-browser-compatibility'],
        evidence: {
          'android-browser-compatibility': {
            result: 'pass',
            testId: 'android.fixture-build',
            commitSha: '0123456789abcdef'.repeat(4),
            evidenceUrl: 'https://github.com/example/repo/actions/runs/456'
          }
        }
      }]
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    const result = spawnSync(process.execPath, [checker, '--manifest', manifestPath, '--release-gate'], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr || result.stdout)
    assert.match(result.stdout, /PASSED/)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})


test('release readiness blocks when a Render service still deploys on commit', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tikora-standard-'))
  try {
    const manifestPath = path.join(directory, 'manifest.json')
    const manifest = {
      schemaVersion: 1,
      standard: 'TIKORA REAL-WORLD FUNCTIONALITY, DEVICE RESOURCE INTEGRATION & ZERO-DEAD-FEATURE STANDARD',
      policy: 'docs/TIKORA_REAL_WORLD_FUNCTIONALITY_STANDARD.md',
      evidenceCategories: ['ui-navigation-interaction'],
      deploymentControls: [{
        serviceName: 'fixture-render-service',
        currentAutoDeploy: 'commit',
        requiredAutoDeploy: 'checksPass',
        configurationStatus: 'pending'
      }],
      workspaces: [{
        id: 'fixture',
        name: 'Fixture',
        repositoryScope: 'test fixture',
        status: 'verified',
        requiredEvidence: ['ui-navigation-interaction'],
        evidence: {
          'ui-navigation-interaction': {
            result: 'pass',
            testId: 'fixture.user-journey',
            commitSha: '0123456789abcdef0123456789abcdef01234567',
            evidenceUrl: 'https://github.com/example/repo/actions/runs/789'
          }
        }
      }]
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    const result = spawnSync(process.execPath, [checker, '--manifest', manifestPath, '--release-gate'], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /auto-deploy is not confirmed/i)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
