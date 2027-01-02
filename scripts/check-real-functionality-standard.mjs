import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const args = process.argv.slice(2)
const releaseGate = args.includes('--release-gate')
const manifestArgIndex = args.indexOf('--manifest')
const manifestPath = manifestArgIndex >= 0 ? args[manifestArgIndex + 1] : 'quality/functional-acceptance.json'
if (manifestArgIndex >= 0 && !manifestPath) {
  console.error('Missing path after --manifest')
  process.exit(2)
}

const root = process.cwd()
const absoluteManifestPath = path.resolve(root, manifestPath)
const errors = []
let manifest

try {
  manifest = JSON.parse(fs.readFileSync(absoluteManifestPath, 'utf8'))
} catch (error) {
  console.error(`Unable to read acceptance ledger at ${manifestPath}: ${error.message}`)
  process.exit(2)
}

const allowedStatuses = new Set(['audit-required', 'verified', 'blocked', 'unavailable', 'not-configured'])
const unique = (values) => new Set(values).size === values.length
const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0

const validateEvidence = (workspace, category, evidence) => {
  const label = workspace.id
  if (!evidence || typeof evidence !== 'object') {
    errors.push(`${label}: verified status requires evidence for ${category}`)
    return
  }
  if (evidence.result === 'not-applicable') {
    if (!isNonEmptyString(evidence.reason)) errors.push(`${label}: ${category} not-applicable evidence needs a reason`)
    if (!isNonEmptyString(evidence.reviewedBy)) errors.push(`${label}: ${category} not-applicable evidence needs a reviewer`)
    if (!isNonEmptyString(evidence.reviewedAt) || Number.isNaN(Date.parse(evidence.reviewedAt))) errors.push(`${label}: ${category} not-applicable evidence needs a valid reviewedAt date`)
    return
  }
  if (evidence.result !== 'pass') {
    errors.push(`${label}: verified status requires passing evidence for ${category}`)
    return
  }
  if (!isNonEmptyString(evidence.testId)) errors.push(`${label}: ${category} evidence needs a testId`)
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(evidence.commitSha || '')) errors.push(`${label}: ${category} evidence needs a valid exact 40- or 64-character commit SHA`)
  try {
    const url = new URL(evidence.evidenceUrl)
    if (url.protocol !== 'https:') throw new Error('HTTPS required')
  } catch {
    errors.push(`${label}: ${category} evidence needs an inspectable HTTPS evidenceUrl`)
  }
}

if (manifest.schemaVersion !== 1) errors.push('schemaVersion must be 1')
if (!isNonEmptyString(manifest.standard)) errors.push('standard name is required')
if (!isNonEmptyString(manifest.policy)) errors.push('policy document path is required')
else if (!fs.existsSync(path.resolve(root, manifest.policy))) errors.push(`policy document does not exist: ${manifest.policy}`)
if (!Array.isArray(manifest.evidenceCategories) || manifest.evidenceCategories.length === 0) {
  errors.push('evidenceCategories must be a non-empty array')
} else if (!unique(manifest.evidenceCategories)) {
  errors.push('evidenceCategories must be unique')
}

if (!Array.isArray(manifest.workspaces) || manifest.workspaces.length === 0) {
  errors.push('workspaces must be a non-empty array')
} else {
  const ids = manifest.workspaces.map((workspace) => workspace.id)
  if (!unique(ids)) errors.push('workspace IDs must be unique')

  for (const workspace of manifest.workspaces) {
    const label = workspace.id || workspace.name || '<unnamed workspace>'
    if (!isNonEmptyString(workspace.id)) errors.push('every workspace needs a stable id')
    if (!isNonEmptyString(workspace.name)) errors.push(`${label}: name is required`)
    if (!isNonEmptyString(workspace.repositoryScope)) errors.push(`${label}: repositoryScope must identify its repository boundary or explicitly state that mapping is pending`)
    if (!allowedStatuses.has(workspace.status)) errors.push(`${label}: unsupported status ${workspace.status}`)
    if (workspace.status === 'verified' && /pending|unconfirmed/i.test(workspace.repositoryScope || '')) {
      errors.push(`${label}: repository ownership must be confirmed before verification`)
    }
    if (!Array.isArray(workspace.requiredEvidence) || workspace.requiredEvidence.length === 0) {
      errors.push(`${label}: requiredEvidence must be a non-empty array`)
      continue
    }
    if (!unique(workspace.requiredEvidence)) errors.push(`${label}: requiredEvidence entries must be unique`)
    for (const category of workspace.requiredEvidence) {
      if (!manifest.evidenceCategories?.includes(category)) errors.push(`${label}: unknown evidence category ${category}`)
    }

    if (['blocked', 'unavailable', 'not-configured'].includes(workspace.status) && !isNonEmptyString(workspace.reason)) {
      errors.push(`${label}: status ${workspace.status} requires a reason`)
    }

    if (workspace.status === 'verified') {
      for (const category of workspace.requiredEvidence) validateEvidence(workspace, category, workspace.evidence?.[category])
    }

    if (releaseGate && workspace.status !== 'verified') {
      errors.push(`${label}: release blocked; current status is ${workspace.status}`)
    }
  }
}


if (releaseGate) {
  if (!Array.isArray(manifest.deploymentControls) || manifest.deploymentControls.length === 0) {
    errors.push('release gate requires a live Render deployment-control inventory')
  } else {
    for (const control of manifest.deploymentControls) {
      const label = control.serviceName || control.serviceId || '<unnamed Render service>'
      if (control.requiredAutoDeploy !== 'checksPass') errors.push(`${label}: required auto-deploy mode must be checksPass`)
      if (control.currentAutoDeploy !== 'checksPass' || control.configurationStatus !== 'configured') {
        errors.push(`${label}: Render auto-deploy is not confirmed as checksPass; current=${control.currentAutoDeploy}, configurationStatus=${control.configurationStatus}`)
      }
    }
  }
}

if (errors.length) {
  console.error(releaseGate ? 'TIKORA release-readiness gate FAILED:' : 'TIKORA functionality-standard validation FAILED:')
  for (const error of errors) console.error(` - ${error}`)
  process.exitCode = 1
} else {
  const count = manifest.workspaces.length
  if (releaseGate) console.log(`TIKORA release-readiness gate PASSED: all ${count} workspaces have commit-linked evidence for every required category.`)
  else console.log(`TIKORA functionality-standard ledger valid: ${count} workspaces registered. Use --release-gate to require verified evidence before release.`)
}
