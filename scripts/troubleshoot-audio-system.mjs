#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
import { execFile as execFileCb } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const execFile = promisify(execFileCb)
const BUCKET = 'tikora-audio'
const REQUIRED_ENV = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
const report = { schemaVersion: 1, phase: 18, title: 'TIKORA deep audio system troubleshooting report', startedAt: new Date().toISOString(), checks: [], assets: [], versions: [], repairs: [], limitations: [] }
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const safe = value => String(value?.message ?? value ?? 'unknown_error').replace(/https?:\/\/\S+/g, '[url]').replace(/\b(token|secret|password|authorization)\b\s*[:=]\s*\S+/ig, '$1=[redacted]').slice(0, 240)
const add = (area, id, name, status, details = {}) => report.checks.push({ area, id: id ?? null, name, status, details })
const validHttps = value => typeof value === 'string' && /^https:\/\//i.test(value)
const positive = value => Number.isFinite(Number(value)) && Number(value) > 0
const fail = (name, details) => add('system', null, name, 'failed', details)
const pass = (name, details) => add('system', null, name, 'passed', details)

async function inspectPhysical(bytes, version, dir) {
  const file = path.join(dir, 'asset.audio')
  await writeFile(file, bytes, { flag: 'wx', mode: 0o600 })
  const stat = await (await import('node:fs/promises')).stat(file)
  const reread = await readFile(file)
  const probeResult = await execFile('ffprobe', ['-v','error','-show_entries','format=format_name,duration:stream=codec_type,codec_name,sample_rate,channels','-of','json',file], { timeout: 30000, maxBuffer: 1024 * 1024 })
  const probe = JSON.parse(probeResult.stdout)
  const stream = (probe.streams ?? []).find(item => item.codec_type === 'audio')
  const formats = String(probe.format?.format_name ?? '').split(',')
  const duration = Number(probe.format?.duration ?? stream?.duration ?? 0) * 1000
  const mimeFormats = {
    'audio/mpeg':['mp3','mp2'], 'audio/mp3':['mp3','mp2'], 'audio/ogg':['ogg'], 'audio/wav':['wav'],
    'audio/x-wav':['wav'], 'audio/flac':['flac'], 'audio/x-flac':['flac'],
    'audio/mp4':['mov','mp4','m4a'], 'audio/x-m4a':['mov','mp4','m4a'], 'audio/aac':['aac'],
  }
  const expectedHash = String(version.sha256 ?? '').toLowerCase()
  const actualHash = digest(reread)
  const tolerance = Math.max(500, Number(version.duration_ms) * 0.02)
  let decode = false
  try {
    await execFile('ffmpeg', ['-nostdin','-v','error','-xerror','-i',file,'-map','0:a:0','-f','null','-'], { timeout: 120000, maxBuffer: 1024 * 1024 })
    decode = true
  } catch {}
  return {
    fileExists: stat.isFile() && stat.size > 0,
    readable: reread.length === stat.size && reread.length === Number(version.file_size_bytes),
    format: Boolean(stream) && (mimeFormats[version.mime_type] ?? []).some(name => formats.includes(name)),
    duration: Number.isFinite(duration) && Math.abs(duration - Number(version.duration_ms)) <= tolerance,
    sampleRate: Number(stream?.sample_rate) === Number(version.sample_rate_hz),
    channels: Number(stream?.channels) === Number(version.channels),
    decoderPlayback: decode,
    checksum: /^[a-f0-9]{64}$/.test(expectedHash) && actualHash === expectedHash,
    observed: { bytes: reread.length, sha256: actualHash, container: formats, codec: stream?.codec_name ?? null, durationMs: Math.round(duration), sampleRateHz: Number(stream?.sample_rate ?? 0), channels: Number(stream?.channels ?? 0) },
  }
}

async function main() {
  const missing = REQUIRED_ENV.filter(key => !process.env[key])
  if (missing.length) {
    fail('configuration', { missing })
    report.summary = { status: 'blocked', passed: 0, failed: 1, blocked: 0 }
    await save()
    process.exitCode = 2
    return
  }
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const tables = [
    ['assets', 'audio_assets', '*'],
    ['versions', 'audio_asset_versions', '*'],
    ['licences', 'audio_asset_licences', '*'],
    ['categories', 'audio_asset_category_links', '*'],
    ['attributions', 'audio_asset_attributions', '*'],
    ['malwareScans', 'audio_asset_malware_scans', '*'],
    ['installations', 'audio_asset_installations', '*'],
  ]
  const data = {}
  for (const [key, table, columns] of tables) {
    const { data: rows, error } = await db.from(table).select(columns)
    if (error) { fail('database_read_' + table, { error: safe(error) }); throw error }
    data[key] = rows ?? []
    pass('database_read_' + table, { rows: data[key].length })
  }
  const assetsById = new Map(data.assets.map(row => [row.id, row]))
  const versionsByAsset = group(data.versions, row => row.asset_id)
  const licencesByVersion = group(data.licences, row => row.version_id)
  const linksByAsset = group(data.categories, row => row.asset_id)
  const attrsByVersion = group(data.attributions, row => row.version_id)
  const scansByVersion = group(data.malwareScans, row => row.version_id)
  const installationsByVersion = group(data.installations, row => row.version_id)
  const duplicateHashes = group(data.versions.filter(v => v.sha256), v => String(v.sha256).toLowerCase())
  const duplicateAssetHashes = group(data.assets.filter(a => a.sha256), a => String(a.sha256).toLowerCase())
  for (const [id, asset] of assetsById) {
    const versions = versionsByAsset.get(id) ?? []
    const current = versions.find(v => v.id === asset.current_version_id)
    const issues = []
    if (!versions.length) issues.push('asset_has_no_version_record')
    if (!asset.title || !asset.original_filename || !asset.source_name || !validHttps(asset.source_page_url) || !validHttps(asset.download_page_url)) issues.push('asset_provenance_or_title_missing')
    if (!(linksByAsset.get(id) ?? []).length) issues.push('asset_has_no_category_link')
    if (asset.current_version_id && (!current || current.asset_id !== id)) issues.push('current_version_reference_broken')
    if (current && (asset.sha256 !== current.sha256 || Number(asset.file_size_bytes) !== Number(current.file_size_bytes) || asset.mime_type !== current.mime_type)) issues.push('current_asset_metadata_mismatch')
    report.assets.push({ assetId: id, title: asset.title ?? null, currentVersionId: asset.current_version_id ?? null, versionCount: versions.length, status: issues.length ? 'failed' : 'passed', issues })
    for (const issue of issues) add('asset', id, issue, 'failed')
  }
  for (const version of data.versions) {
    const asset = assetsById.get(version.asset_id)
    const licences = licencesByVersion.get(version.id) ?? []
    const licence = licences.find(row => row.review_status === 'verified' && row.verified_at && row.commercial_use_allowed && row.redistribution_allowed)
    const scans = scansByVersion.get(version.id) ?? []
    const cleanScan = scans.some(row => row.status === 'clean' && String(row.sha256 ?? '').toLowerCase() === String(version.sha256 ?? '').toLowerCase())
    const issues = []
    if (!asset) issues.push('version_has_no_asset_record')
    if (!version.acquired_at) {
      issues.push('version_not_acquired')
    } else {
      if (!version.storage_path || version.storage_path.startsWith('/') || version.storage_path.includes('..')) issues.push('storage_reference_invalid')
      if (!positive(version.file_size_bytes) || !positive(version.duration_ms) || !positive(version.sample_rate_hz) || !positive(version.channels) || !/^[a-f0-9]{64}$/i.test(version.sha256 ?? '')) issues.push('version_metadata_invalid')
      if (!licences.length) issues.push('licence_record_missing')
      else if (!licence) issues.push('commercial_redistribution_licence_not_verified')
      if (licence?.attribution_required && !licence.attribution_text && !(attrsByVersion.get(version.id) ?? []).some(row => row.required_credit && validHttps(row.source_url) && validHttps(row.licence_url))) issues.push('required_attribution_missing')
      if (!cleanScan) issues.push('clean_malware_scan_for_current_digest_missing')
      const duplicateGroup = duplicateHashes.get(String(version.sha256 ?? '').toLowerCase()) ?? []
      if (duplicateGroup.length > 1) issues.push('duplicate_sha256_versions_review_required')
    }
    const result = { versionId: version.id, assetId: version.asset_id, title: asset?.title ?? version.original_filename ?? null, status: issues.length ? 'failed' : 'passed', issues, physical: null }
    if (version.acquired_at && version.storage_path && positive(version.file_size_bytes) && /^[a-f0-9]{64}$/i.test(version.sha256 ?? '')) {
      const dir = await mkdtemp(path.join(os.tmpdir(), 'tikora-audio-phase18-'))
      try {
        const { data: blob, error } = await db.storage.from(BUCKET).download(version.storage_path)
        if (error || !blob) {
          issues.push('storage_object_download_failed')
          add('storage', version.id, 'storage_object_download', 'failed', { error: safe(error ?? 'empty response') })
        } else {
          const bytes = new Uint8Array(await blob.arrayBuffer())
          result.physical = await inspectPhysical(bytes, version, dir)
          for (const [name, ok] of Object.entries(result.physical).filter(([key]) => key !== 'observed')) {
            if (!ok) issues.push('physical_' + name + '_failed')
            add('physical_file', version.id, name, ok ? 'passed' : 'failed', result.physical.observed)
          }
        }
      } catch (error) {
        issues.push('physical_inspection_failed')
        add('physical_file', version.id, 'inspection', 'failed', { error: safe(error) })
      } finally { await rm(dir, { recursive: true, force: true }) }
    } else {
      add('physical_file', version.id, 'inspection', 'blocked', { reason: 'Version is not acquired or lacks safe inspection metadata.' })
    }
    result.status = issues.includes('version_not_acquired') ? 'blocked' : issues.length ? 'failed' : 'passed'
    result.issues = [...new Set(issues)]
    report.versions.push(result)
    for (const issue of result.issues) add('version', version.id, issue, issue === 'version_not_acquired' ? 'blocked' : 'failed')
    if (process.argv.includes('--repair') && result.issues.some(issue => issue.startsWith('physical_') || issue === 'storage_object_download_failed') && asset?.current_version_id === version.id && asset.is_active) {
      const { error } = await db.from('audio_assets').update({ is_active: false, availability_status: 'unavailable', verification_status: 'pending', verified_at: null, updated_at: new Date().toISOString() }).eq('id', asset.id).eq('current_version_id', version.id)
      if (error) { report.repairs.push({ assetId: asset.id, versionId: version.id, status: 'failed', error: safe(error) }) }
      else report.repairs.push({ assetId: asset.id, versionId: version.id, status: 'quarantined', reason: result.issues.filter(issue => issue.startsWith('physical_') || issue === 'storage_object_download_failed') })
    }
  }
  for (const [hash, versions] of duplicateHashes) if (versions.length > 1) add('duplicate', null, 'duplicate_version_sha256', 'warning', { sha256: hash, versionIds: versions.map(v => v.id) })
  for (const [hash, assets] of duplicateAssetHashes) if (assets.length > 1) add('duplicate', null, 'duplicate_asset_sha256', 'warning', { sha256: hash, assetIds: assets.map(a => a.id) })
  report.limitations.push('Storage objects without any database reference are not enumerated by this audit; a separate recursive bucket inventory is required.')
  report.limitations.push('Browser/OS speaker output, background notifications, Bluetooth routing and LiveKit track playback require device/event fixtures.')
  report.limitations.push('A clean malware scan and recorded licence review are attestations; this audit does not independently prove legal rights or scanner quality.')
  const failed = report.checks.filter(item => item.status === 'failed').length
  const blocked = report.checks.filter(item => item.status === 'blocked').length
  const passed = report.checks.filter(item => item.status === 'passed').length
  const duplicateHashGroups = [...duplicateHashes.values()].filter(rows => rows.length > 1).length
  report.summary = { status: failed ? 'failed' : blocked || duplicateHashGroups ? 'partial' : 'passed', passed, failed, blocked, assetsExamined: report.assets.length, versionsExamined: report.versions.length, duplicateHashGroups, repairs: report.repairs.length }
  await save()
  if (failed || blocked || duplicateHashGroups) process.exitCode = 1
}
function group(rows, key) { const map = new Map(); for (const row of rows) { const value = key(row); map.set(value, [...(map.get(value) ?? []), row]) } return map }
async function save() {
  report.completedAt = new Date().toISOString()
  const target = path.resolve(process.env.TIKORA_AUDIO_TROUBLESHOOT_REPORT ?? 'artifacts/audio-phase-18-troubleshooting.json')
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, JSON.stringify(report, null, 2), { mode: 0o600 })
  process.stdout.write(JSON.stringify(report, null, 2) + '\n')
}
main().catch(async error => { fail('fatal', { error: safe(error) }); report.summary = { status: 'failed', fatal: true }; await save(); process.exitCode = 1 })
