import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './audio-asset-admin.css'

type Asset = {
  id: string; title: string; source_name: string; source_page_url: string; mime_type: string; file_size_bytes: number
  duration_ms: number; sha256: string; categories: string[]; verification_status: string
  is_active: boolean; availability_status: string; asset_version: number; current_version_id: string | null
  licence_name: string; licence_url: string; commercial_use_allowed: boolean; redistribution_allowed: boolean
  attribution_required: boolean; attribution_text: string | null; copyright_owner: string | null
}
type Category = { category_id: string; display_name: string; description: string; sort_order: number; is_enabled: boolean }
type Detail = {
  asset: Asset
  versions: Array<{ id: string; version_number: number; original_filename: string; mime_type: string; file_size_bytes: number; duration_ms: number; sample_rate_hz: number; channels: number; sha256: string; verification_status: string; verified_at: string | null; acquired_at: string | null; created_at: string; lifecycle_status: string; last_verification_at: string | null }>
  licences: Array<{ id: string; version_id: string; licence_name: string; licence_url: string; commercial_use_allowed: boolean; redistribution_allowed: boolean; review_status: string; verified_at: string | null; attribution_required: boolean; attribution_text: string | null; copyright_owner: string | null }>
  attributions: Array<{ id: string; version_id: string; creator_name: string | null; required_credit: string | null; source_url: string; licence_url: string }>
  installations: Array<{ id: string; version_id: string; platform: string; install_target: string; status: string; operational_status: string; health_checked_at: string | null; health_note: string; last_error: string | null }>
  downloads: Array<{ id: string; version_id: string; event_type: string; outcome: string; created_at: string }>
  integrityChecks: Array<{ id: string; version_id: string; outcome: string; checksum_valid: boolean | null; signature_valid: boolean | null; created_at: string; details: string }>
  malwareScans: Array<{ id: string; version_id: string; sha256: string; status: string; scanner_name: string; report_sha256: string | null; created_at: string }>
  verificationReports: Array<{ id: string; status: string; assets_examined: number; assets_passed: number; assets_failed: number; started_at: string; completed_at: string | null }>
}
const api = async <T,>(body: Record<string, unknown>): Promise<T> => {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.functions.invoke('audio-catalog-api', { body })
  if (error) throw new Error(error.message || 'Audio management request failed.')
  if (!data || data.error) throw new Error(data?.error || 'Audio management returned no data.')
  return data as T
}
const fmt = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'

export default function AudioAssetAdmin({ session }: { session: Session | null }) {
  const [authorized, setAuthorized] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [assets, setAssets] = useState<Asset[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [downloads, setDownloads] = useState<Array<Record<string, unknown>>>([])
  const [verificationReports, setVerificationReports] = useState<Array<{id:string;trigger_source:string;status:string;started_at:string;completed_at:string|null;assets_examined:number;assets_passed:number;assets_failed:number;report:{assets?:Array<{assetId:string;title:string;status:string;lifecycleStatus:string;checks:Array<{name:string;status:string;errorCode:string|null}>}>}}>>([])
  const [tab, setTab] = useState<'assets'|'categories'|'downloads'|'verification'>('assets')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [replacementFile, setReplacementFile] = useState<File | null>(null)
  const [attributionEdits, setAttributionEdits] = useState<Record<string,string>>({})
  const [categoryEdits, setCategoryEdits] = useState<Record<string,{name:string;description:string}>>({})
  const [replacement, setReplacement] = useState({ durationMs: '', sampleRateHz: '44100', channels: '2', licenceName: '', licenceUrl: '', sourcePageUrl: '', downloadPageUrl: '', sourceName: '', commercialUseAllowed: false, redistributionAllowed: false, modificationAllowed: false, attributionRequired: true, attributionText: '', copyrightOwner: '' })

  const refresh = useCallback(async () => {
    const result = await api<{ assets: Asset[] }>({ action: 'admin_catalogue', query, category: category === 'all' ? '' : category, status, limit: 100 })
    setAssets(result.assets ?? [])
    if (selectedId && !(result.assets ?? []).some(item => item.id === selectedId)) setSelectedId('')
  }, [query, category, status, selectedId])

  const loadDetail = useCallback(async (id: string) => {
    if (!id) { setDetail(null); return }
    const result = await api<Detail>({ action: 'admin_asset_details', assetId: id })
    setDetail(result)
  }, [])

  useEffect(() => {
    let alive = true
    if (!session || !supabase) { setAuthChecked(true); setAuthorized(false); return }
    void api<{ assets: Asset[] }>({ action: 'admin_catalogue', limit: 1 })
      .then(() => { if (alive) setAuthorized(true) })
      .catch(() => { if (alive) setAuthorized(false) })
      .finally(() => { if (alive) setAuthChecked(true) })
    return () => { alive = false }
  }, [session])

  useEffect(() => {
    if (!authorized) return
    let alive = true
    void Promise.all([
      api<{ assets: Asset[] }>({ action: 'admin_catalogue', query, category: category === 'all' ? '' : category, status, limit: 100 }),
      api<{ categories: Category[] }>({ action: 'admin_categories' }),
      api<{ downloads: Array<Record<string, unknown>> }>({ action: 'admin_download_history', limit: 100 }),
      api<{ runs: typeof verificationReports }>({ action: 'admin_verification_reports', limit: 20 }),
    ]).then(([a,c,d,v]) => { if (alive) { setAssets(a.assets ?? []); setCategories(c.categories ?? []); setDownloads(d.downloads ?? []); setVerificationReports(v.runs ?? []) } })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Could not load the audio asset catalogue.') })
    return () => { alive = false }
  }, [authorized, query, category, status])

  useEffect(() => {
    if (!authorized || !selectedId) { setDetail(null); return }
    void loadDetail(selectedId).catch(e => setError(e instanceof Error ? e.message : 'Could not load asset details.'))
  }, [authorized, selectedId, loadDetail])

  async function run(action: string, payload: Record<string, unknown>, success: string) {
    setBusy(true); setError(''); setNotice('')
    try { await api({ action, ...payload }); setNotice(success); await refresh(); if (action === 'admin_category_update') { const result = await api<{ categories: Category[] }>({ action: 'admin_categories' }); setCategories(result.categories ?? []) } if (action === 'admin_download_history') { const result = await api<{ downloads: Array<Record<string, unknown>> }>({ action: 'admin_download_history', limit: 100 }); setDownloads(result.downloads ?? []) } if (selectedId) await loadDetail(selectedId) }
    catch (e) { setError(e instanceof Error ? e.message : 'The management action failed.') }
    finally { setBusy(false) }
  }

  async function reviewLicence(licence: Detail['licences'][number], decision: 'verified'|'rejected') {
    if (!detail) return
    await run('admin_review_licence', { versionId: licence.version_id, licenceId: licence.id, decision }, decision === 'verified' ? 'Licence marked verified. Technical verification and activation remain separate.' : 'Licence rejected.')
  }

  async function checkFile(versionId: string) {
    if (!detail) return
    await run('admin_file_check', { assetId: detail.asset.id, versionId }, 'Stored-file integrity check recorded. Review the result below.')
  }

  async function activate(versionId: string) {
    if (!detail) return
    await run('admin_asset_activation', { assetId: detail.asset.id, versionId, activate: true }, 'Version activated.')
  }

  async function replaceAsset() {
    if (!detail || !replacementFile) return
    setBusy(true); setError(''); setNotice('')
    try {
      const mimeMap: Record<string,string> = { mp3:'audio/mpeg', ogg:'audio/ogg', wav:'audio/wav', flac:'audio/flac', m4a:'audio/mp4' }
      const ext = replacementFile.name.split('.').pop()?.toLowerCase() ?? ''
      const mime = replacementFile.type || mimeMap[ext]
      if (!mime || !['audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a'].includes(mime)) throw new Error('Choose a supported MP3, OGG, WAV, FLAC or M4A recording.')
      if (replacementFile.size < 1 || replacementFile.size > 25 * 1024 * 1024) throw new Error('The audio file must be between 1 byte and 25 MB.')
      const required = ['durationMs','sampleRateHz','channels','licenceName','licenceUrl','sourcePageUrl','downloadPageUrl','sourceName'] as const
      if (required.some(k => !replacement[k].trim())) throw new Error('Complete all replacement metadata and source/licence URLs before uploading.')
      const init = await api<{ uploadId:string; assetId:string; versionNumber:number; path:string; token:string }>({ action:'upload_init', assetId:detail.asset.id, mimeType:mime })
      const storage = supabase!.storage.from('tikora-audio')
      const { error: uploadError } = await storage.uploadToSignedUrl(init.path, init.token, replacementFile, { contentType:mime, upsert:false })
      if (uploadError) throw new Error(uploadError.message || 'Secure audio upload failed.')
      const completed = await api<{ versionId:string; sha256:string; status:string }>({
        action:'upload_complete', assetId:init.assetId, uploadId:init.uploadId, versionNumber:init.versionNumber,
        mimeType:mime, title:detail.asset.title, description:'Replacement version submitted for review.',
        originalFilename:replacementFile.name, sourceName:replacement.sourceName,
        sourcePageUrl:replacement.sourcePageUrl, downloadPageUrl:replacement.downloadPageUrl,
        licenceName:replacement.licenceName, licenceUrl:replacement.licenceUrl,
        durationMs:Number(replacement.durationMs), sampleRateHz:Number(replacement.sampleRateHz), channels:Number(replacement.channels),
        categories:detail.asset.categories, tags:[], commercialUseAllowed:replacement.commercialUseAllowed, redistributionAllowed:replacement.redistributionAllowed,
        modificationAllowed:replacement.modificationAllowed, attributionRequired:replacement.attributionRequired,
        attributionText:replacement.attributionText, copyrightOwner:replacement.copyrightOwner,
      })
      setReplacementFile(null)
      setNotice('Replacement uploaded as version ' + init.versionNumber + ' (' + completed.status + '). It is pending independent licence and technical verification; the current version remains unchanged.')
      await refresh(); await loadDetail(detail.asset.id)
    } catch (e) { setError(e instanceof Error ? e.message : 'Replacement upload failed.') }
    finally { setBusy(false) }
  }

  if (!session || !authChecked || !authorized) return null

  return <section className="panel-card tikora-audio-admin" aria-labelledby="audio-admin-heading">
    <div className="section-heading-row compact"><div><div className="eyebrow">ADMINISTRATION · AUDIO OPERATIONS</div><h2 id="audio-admin-heading">Audio asset management</h2></div><span className="period-chip">{assets.length} records</span></div>
    <p className="studio-muted">Manage acquired files, licences, integrity checks, immutable versions, distribution and installation records. Pending or unverified assets remain unavailable to users.</p>
    <div className="audio-admin-tabs">
      <button type="button" className={tab==='assets'?'active':''} onClick={()=>setTab('assets')}>Asset catalogue</button>
      <button type="button" className={tab==='categories'?'active':''} onClick={()=>setTab('categories')}>Categories</button>
      <button type="button" className={tab==='downloads'?'active':''} onClick={()=>setTab('downloads')}>Download events</button>
      <button type="button" className={tab==='verification'?'active':''} onClick={()=>setTab('verification')}>Verification reports</button>
    </div>
    {error && <div className="audio-library-alert" role="alert">{error}</div>}
    {notice && <div className="audio-admin-notice" role="status">{notice}</div>}
    {tab==='assets' && <>
      <div className="audio-admin-filters">
        <input aria-label="Search assets" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title or source" />
        <select aria-label="Filter category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{categories.map(c=><option key={c.category_id} value={c.category_id}>{c.display_name}</option>)}</select>
        <select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}>{['all','pending','approved','verified','rejected','active','inactive','quarantined','withdrawn','unavailable'].map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select>
        <button type="button" className="button button-soft" disabled={busy} onClick={()=>void refresh()}>Refresh</button>
      </div>
      <div className="audio-admin-layout">
        <div className="audio-admin-list">
          {assets.length===0 ? <p className="studio-muted">No asset records match these filters. No sample or placeholder recordings are created.</p> : assets.map(asset=><button type="button" key={asset.id} className={'audio-admin-asset '+(selectedId===asset.id?'selected':'')} onClick={()=>setSelectedId(asset.id)}>
            <strong>{asset.title}</strong><small>{asset.source_name} · v{asset.asset_version} · {fmt(asset.file_size_bytes)}</small>
            <span>{asset.verification_status} · {asset.availability_status} · {asset.is_active?'active':'inactive'}</span>
          </button>)}
        </div>
        <div className="audio-admin-detail">
          {!detail ? <p className="studio-muted">Select an asset to inspect its licence, versions, attribution, integrity, downloads and installation records.</p> : <>
            <h3>{detail.asset.title}</h3><p className="studio-muted">{detail.asset.id}</p>
            <dl className="audio-admin-metadata">
              <div><dt>State</dt><dd>{detail.asset.verification_status} / {detail.asset.availability_status} / {detail.asset.is_active?'active':'inactive'}</dd></div>
              <div><dt>Current version</dt><dd>{detail.asset.asset_version} · {detail.asset.current_version_id ?? 'none'}</dd></div>
              <div><dt>Format / size</dt><dd>{detail.asset.mime_type} · {fmt(detail.asset.file_size_bytes)}</dd></div>
              <div><dt>SHA-256</dt><dd className="audio-hash">{detail.asset.sha256}</dd></div>
              <div><dt>Source</dt><dd><a href={detail.asset.source_page_url} target="_blank" rel="noreferrer">{detail.asset.source_name}</a></dd></div>
              <div><dt>Licence</dt><dd><a href={detail.asset.licence_url} target="_blank" rel="noreferrer">{detail.asset.licence_name}</a> · commercial {String(detail.asset.commercial_use_allowed)} · redistribution {String(detail.asset.redistribution_allowed)}</dd></div>
              <div><dt>Attribution</dt><dd>{detail.asset.attribution_required?'Required':'Not required'} · {detail.asset.attribution_text || 'No credit text'}</dd></div>
            </dl>
            <h4>Licence review</h4>
            {detail.licences.map(l=><div className="audio-admin-record" key={l.id}><span>v{detail.versions.find(v=>v.id===l.version_id)?.version_number} · {l.licence_name} · {l.review_status} · commercial {String(l.commercial_use_allowed)} / redistribution {String(l.redistribution_allowed)}</span><div><button type="button" disabled={busy||l.review_status==='verified'||!l.commercial_use_allowed||!l.redistribution_allowed} onClick={()=>void reviewLicence(l,'verified')}>Approve licence</button><button type="button" disabled={busy||l.review_status==='rejected'} onClick={()=>void reviewLicence(l,'rejected')}>Reject</button></div></div>)}
            <h4>Immutable versions</h4>
            {detail.versions.map(v=><div className="audio-admin-record" key={v.id}><span>v{v.version_number} · {v.verification_status} · lifecycle: {v.lifecycle_status} · {fmt(v.file_size_bytes)} · {v.sha256.slice(0,16)}… · {v.acquired_at?'acquired':'not acquired'}</span><div><button type="button" disabled={busy} onClick={()=>void checkFile(v.id)}>Check stored file</button><button type="button" disabled={busy} onClick={()=>void run('admin_malware_rescan',{assetId:detail.asset.id,versionId:v.id},'Malware scan result recorded.')}>Scan for malware</button><button type="button" disabled={busy||v.verification_status!=='verified'||!v.acquired_at||detail.asset.current_version_id===v.id} onClick={()=>void activate(v.id)}>Activate version</button></div></div>)}
            <h4>Asset controls</h4>
            {detail.asset.is_active ? <button type="button" className="button button-danger" disabled={busy} onClick={()=>void run('admin_asset_activation',{assetId:detail.asset.id,activate:false},'Asset withdrawn. Version history and preferences are preserved.')}>Deactivate / withdraw asset</button> : <p className="studio-muted">Inactive assets can only be activated through a version that passes technical and licence verification.</p>}
            <h4>Replace file (new immutable version)</h4>
            <p className="studio-muted">Replacement never overwrites the old object. The new version stays pending until independent review.</p>
            <div className="audio-replacement-grid">
              <label>Audio file<input type="file" accept=".mp3,.ogg,.wav,.flac,.m4a,audio/*" onChange={e=>setReplacementFile(e.target.files?.[0]??null)} /></label>
              <label>Duration (ms)<input value={replacement.durationMs} onChange={e=>setReplacement(v=>({...v,durationMs:e.target.value}))} /></label>
              <label>Sample rate (Hz)<input value={replacement.sampleRateHz} onChange={e=>setReplacement(v=>({...v,sampleRateHz:e.target.value}))} /></label>
              <label>Channels<input value={replacement.channels} onChange={e=>setReplacement(v=>({...v,channels:e.target.value}))} /></label>
              <label>Source name<input value={replacement.sourceName} onChange={e=>setReplacement(v=>({...v,sourceName:e.target.value}))} /></label>
              <label>Source page URL<input value={replacement.sourcePageUrl} onChange={e=>setReplacement(v=>({...v,sourcePageUrl:e.target.value}))} /></label>
              <label>Download page URL<input value={replacement.downloadPageUrl} onChange={e=>setReplacement(v=>({...v,downloadPageUrl:e.target.value}))} /></label>
              <label>Licence name<input value={replacement.licenceName} onChange={e=>setReplacement(v=>({...v,licenceName:e.target.value}))} /></label>
              <label>Licence URL<input value={replacement.licenceUrl} onChange={e=>setReplacement(v=>({...v,licenceUrl:e.target.value}))} /></label>
              <label>Copyright owner<input value={replacement.copyrightOwner} onChange={e=>setReplacement(v=>({...v,copyrightOwner:e.target.value}))} /></label>
              <label>Attribution text<input value={replacement.attributionText} onChange={e=>setReplacement(v=>({...v,attributionText:e.target.value}))} /></label>
              <label><input type="checkbox" checked={replacement.commercialUseAllowed} onChange={e=>setReplacement(v=>({...v,commercialUseAllowed:e.target.checked}))} /> Commercial use allowed</label>
              <label><input type="checkbox" checked={replacement.redistributionAllowed} onChange={e=>setReplacement(v=>({...v,redistributionAllowed:e.target.checked}))} /> Redistribution allowed</label>
              <label><input type="checkbox" checked={replacement.modificationAllowed} onChange={e=>setReplacement(v=>({...v,modificationAllowed:e.target.checked}))} /> Modification allowed</label>
              <label><input type="checkbox" checked={replacement.attributionRequired} onChange={e=>setReplacement(v=>({...v,attributionRequired:e.target.checked}))} /> Attribution required</label>
            </div>
            <button type="button" className="button button-primary" disabled={busy||!replacementFile} onClick={()=>void replaceAsset()}>{busy?'Uploading…':'Upload replacement version'}</button>
            <h4>Installation records</h4>
            <div className="audio-admin-install-actions">
              {(['web','android','ios','backend'] as const).map(platform=><button type="button" key={platform} disabled={busy||!detail.asset.is_active||!detail.asset.current_version_id} onClick={()=>void run('admin_installation_update',{assetId:detail.asset.id,versionId:detail.asset.current_version_id,platform,installTarget:'tikora-'+platform,status:'installed'},platform+' installation recorded. Only record this after confirming deployment on that target.')}>Record {platform} installed</button>)}
              <button type="button" disabled={busy||!detail.asset.current_version_id} onClick={()=>void run('admin_installation_update',{assetId:detail.asset.id,versionId:detail.asset.current_version_id,platform:'web',installTarget:'tikora-web',status:'failed',lastError:'Admin marked installation failed.'},'Failed installation recorded.')}>Record web failure</button>
            </div>
            {detail.installations.length===0?<p className="studio-muted">No installation records.</p>:detail.installations.map(i=><div className="audio-admin-record" key={i.id}><span>{i.platform} / {i.install_target} · install {i.status} · health {i.operational_status} {i.health_note||i.last_error||''}</span><div>{(['operational','degraded','offline'] as const).map(health=><button type="button" key={health} disabled={busy} onClick={()=>void run('admin_installation_health_update',{installationId:i.id,operationalStatus:health,healthNote:'Admin-attested after platform verification.'},'Operational health state recorded.')}>{health}</button>)}{['removed','rolled_back','failed'].map(s=><button type="button" key={s} disabled={busy} onClick={()=>void run('admin_installation_update',{assetId:detail.asset.id,versionId:i.version_id,platform:i.platform,installTarget:i.install_target,status:s,lastError:s==='failed'?'Admin marked installation failed.':null},'Installation state updated.')}>{s}</button>)}</div></div>)}
            <h4>Integrity history</h4>{detail.integrityChecks.map(i=><div className="audio-admin-record" key={i.id}><span>{i.outcome} · checksum {String(i.checksum_valid)} · signature {String(i.signature_valid)} · {new Date(i.created_at).toLocaleString()}</span></div>)}
            <h4>Malware scan history</h4>{detail.malwareScans.length===0?<p className="studio-muted">No malware scan attestation. Assets without a clean scan cannot be activated or delivered.</p>:detail.malwareScans.map(scan=><div className="audio-admin-record" key={scan.id}><span>{scan.status} · {scan.scanner_name} · SHA-256 {scan.sha256.slice(0,16)}… · {new Date(scan.created_at).toLocaleString()}</span></div>)}
            <h4>Download / preview events</h4>{detail.downloads.map(i=><div className="audio-admin-record" key={i.id}><span>{i.event_type} · {i.outcome} · {new Date(i.created_at).toLocaleString()}</span></div>)}
            <h4>Attribution records</h4>{detail.attributions.map(a=><div className="audio-admin-record" key={a.id}><span>{a.creator_name||'Creator unspecified'} · <a href={a.source_url} target="_blank" rel="noreferrer">source</a> · <a href={a.licence_url} target="_blank" rel="noreferrer">licence</a></span><div><input aria-label="Required attribution credit" value={attributionEdits[a.id] ?? a.required_credit ?? ''} onChange={e=>setAttributionEdits(v=>({...v,[a.id]:e.target.value}))} /><button type="button" disabled={busy} onClick={()=>void run('admin_attribution_update',{attributionId:a.id,creatorName:a.creator_name??'',requiredCredit:attributionEdits[a.id]??a.required_credit??''},'Attribution record updated.')}>Save credit</button></div></div>)}
          </>}
        </div>
      </div>
    </>}
    {tab==='categories' && <div className="audio-admin-category-list">{categories.map(c=><div className="audio-admin-record" key={c.category_id}><div className="audio-admin-category-edit"><strong>{c.category_id}</strong><input aria-label={'Category display name '+c.category_id} value={categoryEdits[c.category_id]?.name??c.display_name} onChange={e=>setCategoryEdits(v=>({...v,[c.category_id]:{name:e.target.value,description:v[c.category_id]?.description??c.description}}))} /><input aria-label={'Category description '+c.category_id} value={categoryEdits[c.category_id]?.description??c.description} onChange={e=>setCategoryEdits(v=>({...v,[c.category_id]:{name:v[c.category_id]?.name??c.display_name,description:e.target.value}}))} /><button type="button" disabled={busy} onClick={()=>void run('admin_category_update',{categoryId:c.category_id,displayName:categoryEdits[c.category_id]?.name??c.display_name,description:categoryEdits[c.category_id]?.description??c.description,enabled:c.is_enabled},'Category metadata updated.')}>Save details</button></div><label><input type="checkbox" checked={c.is_enabled} onChange={e=>void run('admin_category_update',{categoryId:c.category_id,displayName:categoryEdits[c.category_id]?.name??c.display_name,description:categoryEdits[c.category_id]?.description??c.description,enabled:e.target.checked},'Category availability updated.')} /> Enabled</label></div>)}</div>}
    {tab==='verification' && <div className="audio-admin-category-list">
      {verificationReports.length===0?<p className="studio-muted">No automated verification runs have been recorded. Run <code>npm run audio:verify</code> from the trusted verification worker after applying the Phase 16 migration.</p>:verificationReports.map(run=><details className="audio-admin-record" key={run.id}><summary><strong>{run.status}</strong> · {run.assets_passed}/{run.assets_examined} assets passed · {run.assets_failed} failed · {new Date(run.started_at).toLocaleString()}</summary><p className="studio-muted">Run {run.id} · trigger {run.trigger_source} · completed {run.completed_at?new Date(run.completed_at).toLocaleString():'in progress'}</p>{(run.report?.assets??[]).map(asset=><div className="audio-admin-record" key={asset.versionId??asset.assetId}><strong>{asset.title}</strong> · {asset.status} · lifecycle {asset.lifecycleStatus}<ul>{asset.checks.map((c,i)=><li key={c.name+'-'+i}>{c.name}: {c.status}{c.errorCode?' · '+c.errorCode:''}</li>)}</ul></div>)}</details>)}
      <button type="button" className="button button-soft" disabled={busy} onClick={()=>void api<{runs:typeof verificationReports}>({action:'admin_verification_reports',limit:20}).then(x=>setVerificationReports(x.runs??[])).catch(e=>setError(e instanceof Error?e.message:'Could not refresh verification reports.'))}>Refresh verification reports</button>
    </div>}
    {tab==='downloads' && <div className="audio-admin-category-list">{downloads.length===0?<p className="studio-muted">No preview/download URL events recorded.</p>:downloads.map((d,i)=><div className="audio-admin-record" key={String(d.id??i)}><span>{String(d.event_type)} · {String(d.outcome)} · asset {String(d.asset_id)} · {new Date(String(d.created_at)).toLocaleString()}</span></div>)}</div>}
  </section>
}
