import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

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
      for (const category of workspace.requiredEvidence) {
        const evidence = workspace.evidence?.[category]
        if (!evidence || evidence.result !== 'pass') {
          errors.push(`${label}: verified status requires passing evidence for ${category}`)
          continue
        }
        if (!isNonEmptyString(evidence.testId)) errors.push(`${label}: ${category} evidence needs a testId`)
        if (!/^[a-f0-9]{40}$/i.test(evidence.commitSha || '')) errors.push(`${label}: ${category} evidence needs the exact 40-character commit SHA`)
        try {
          const url = new URL(evidence.evidenceUrl)
          if (url.protocol !== 'https:') throw new Error('HTTPS required')
        } catch {
          errors.push(`${label}: ${category} evidence needs an inspectable HTTPS evidenceUrl`)
        }
      }
    }

    if (releaseGate && workspace.status !== 'verified') {
      errors.push(`${label}: release blocked; current status is ${workspace.status}`)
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

export const validateAcceptanceManifest = (candidate, options = {}) => {
  const candidateErrors = []
  if (!candidate || candidate.schemaVersion !== 1 || !Array.isArray(candidate.workspaces)) return ['invalid acceptance manifest']
  const categories = candidate.evidenceCategories || []
  for (const workspace of candidate.workspaces) {
    if (options.releaseGate && workspace.status !== 'verified') candidateErrors.push(`${workspace.id}: not verified`)
    if (workspace.status === 'verified') {
      for (const category of workspace.requiredEvidence || []) {
        const evidence = workspace.evidence?.[category]
        if (!evidence || evidence.result !== 'pass' || !/^[a-f0-9]{40}$/i.test(evidence.commitSha || '') || !isNonEmptyString(evidence.testId)) {
          candidateErrors.push(`${workspace.id}: missing valid evidence for ${category}`)
        }
      }
    }
    for (const category of workspace.requiredEvidence || []) if (!categories.includes(category)) candidateErrors.push(`${workspace.id}: unknown category ${category}`)
  }
  return candidateErrors
}
