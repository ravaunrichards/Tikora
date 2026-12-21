import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './phase12-centre.css'

type Props = { session: Session | null; onNotify: (message: string) => void }
type VerificationApplication = { id: string; verification_type: string; status: string; created_at: string; review_note: string | null; appeal_reason: string | null }
type LiveProApplication = { id: string; level: string; status: string; created_at: string; review_note: string | null }
type Membership = { level: string; status: string; expires_at: string | null; permissions: Record<string, boolean> }
type ProgressRow = { tier_key: string; display_name: string; minimum_gifter_level: number; current_gifter_level: number; earned: boolean; achievement_key: string; achievement_title: string; achievement_description: string; achievement_progress: number; achievement_target: number; achievement_earned_at: string | null }

const verificationTypes = [
  ['identity', 'Identity'], ['creator', 'Creator'], ['celebrity', 'Celebrity'],
  ['business', 'Business'], ['brand', 'Brand'], ['organisation', 'Organisation'],
] as const
const liveLevels = [
  { value: 'starter', label: 'Starter', detail: 'Entry professional tools; manual review.' },
  { value: 'pro', label: 'Pro', detail: 'HD video, analytics and scheduled LIVE · 100 followers.' },
  { value: 'studio', label: 'Studio', detail: 'Recording and advanced scheduling · 500 followers.' },
  { value: 'elite', label: 'Elite', detail: 'Advanced broadcast controls · 2,000 followers.' },
]

export default function Phase12Centre({ session, onNotify }: Props) {
  const [verificationType, setVerificationType] = useState('creator')
  const [statement, setStatement] = useState('')
  const [legalName, setLegalName] = useState('')
  const [publicName, setPublicName] = useState('')
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [documentKind, setDocumentKind] = useState('supporting_document')
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [verification, setVerification] = useState<VerificationApplication[]>([])
  const [liveStatement, setLiveStatement] = useState('')
  const [liveLevel, setLiveLevel] = useState('starter')
  const [liveApplications, setLiveApplications] = useState<LiveProApplication[]>([])
  const [membership, setMembership] = useState<Membership | null>(null)
  const [progress, setProgress] = useState<ProgressRow[]>([])
  const [appealText, setAppealText] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    if (!session || !supabase) return
    const db = supabase as any
    await db.rpc('refresh_tikora_community_achievements')
    const [v, l, m, p] = await Promise.all([
      db.from('tikora_verification_applications').select('id,verification_type,status,created_at,review_note,appeal_reason').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      (supabase as any).from('tikora_live_pro_applications').select('id,level,status,created_at,review_note').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      (supabase as any).from('tikora_live_pro_memberships').select('level,status,expires_at,permissions').eq('user_id', session.user.id).maybeSingle(),
      db.rpc('get_tikora_badge_progression'),
    ])
    if (v.error) setError(v.error.message)
    else setVerification((v.data ?? []) as VerificationApplication[])
    if (l.error) setError(l.error.message)
    else setLiveApplications((l.data ?? []) as LiveProApplication[])
    if (m.error) setError(m.error.message)
    else setMembership(m.data as Membership | null)
    if (p.error) setError(p.error.message)
    else setProgress((p.data ?? []) as ProgressRow[])
  }

  useEffect(() => { void load() }, [session?.user.id])

  async function applyVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !supabase || busy) return
    const db = supabase as any
    setBusy(true); setError('')
    try {
      const { data: id, error: applyError } = await (supabase as any).rpc('submit_tikora_verification_application', {
        p_type: verificationType, p_statement: statement.trim(), p_evidence_url: evidenceUrl.trim() || null,
        p_legal_name: legalName.trim() || null, p_public_name: publicName.trim() || null,
      })
      if (applyError) throw applyError
      if (!id) throw new Error('Application was not created.')
      if (documentFile) {
        const ext = documentFile.name.split('.').pop()?.toLowerCase() ?? ''
        if (!['pdf','jpg','jpeg','png'].includes(ext) || documentFile.size > 10 * 1024 * 1024) throw new Error('Upload a PDF, JPG or PNG up to 10 MB.')
        const path = session.user.id + '/' + crypto.randomUUID() + '.' + ext
        const { error: uploadError } = await db.storage.from('tikora-verification-private').upload(path, documentFile, { contentType: documentFile.type, upsert: false })
        if (uploadError) throw uploadError
        const { error: registerError } = await (supabase as any).rpc('register_tikora_verification_document', {
          p_application_id: id, p_object_path: path, p_document_kind: documentKind,
          p_mime_type: documentFile.type, p_byte_size: documentFile.size,
        })
        if (registerError) throw registerError
      }
      setStatement(''); setLegalName(''); setPublicName(''); setEvidenceUrl(''); setDocumentFile(null)
      onNotify('Verification application submitted for independent review.')
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Verification application failed.') }
    finally { setBusy(false) }
  }

  async function applyLivePro(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !supabase || busy) return
    setBusy(true); setError('')
    try {
      const { error: applyError } = await (supabase as any).rpc('submit_tikora_live_pro_application', { p_level: liveLevel, p_statement: liveStatement.trim() })
      if (applyError) throw applyError
      setLiveStatement('')
      onNotify('LIVE PRO application submitted. Membership remains inactive until approval.')
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'LIVE PRO application failed.') }
    finally { setBusy(false) }
  }

  async function appealVerification(id: string) {
    if (!supabase || busy) return
    const db = supabase as any
    setBusy(true); setError('')
    const { error: appealError } = await (supabase as any).rpc('appeal_tikora_verification_decision', { p_application_id: id, p_reason: appealText[id]?.trim() ?? '' })
    if (appealError) setError(appealError.message)
    else { onNotify('Verification appeal submitted.'); await load() }
    setBusy(false)
  }

  async function appealLivePro(id: string) {
    if (!supabase || busy) return
    setBusy(true); setError('')
    const { error: appealError } = await (supabase as any).rpc('appeal_tikora_live_pro_decision', { p_application_id: id, p_reason: appealText[id]?.trim() ?? '' })
    if (appealError) setError(appealError.message)
    else { onNotify('LIVE PRO appeal submitted.'); await load() }
    setBusy(false)
  }

  const tiers = useMemo(() => [...new Map(progress.map(row => [row.tier_key, row])).values()], [progress])
  const achievements = useMemo(() => [...new Map(progress.map(row => [row.achievement_key, row])).values()], [progress])

  if (!session) return <section className="panel-card phase12-panel"><h2>Verification, LIVE PRO & badges</h2><p>Sign in to manage applications and view progression.</p></section>

  return <div className="page-stack phase12-centre">
    <section className="panel-card phase12-panel">
      <span className="eyebrow">IDENTITY & TRUST</span><h2>Verification Centre</h2>
      <p className="studio-muted">Verification confirms an account's identity or public representation. It is separate from LIVE PRO membership and does not require payment.</p>
      <form className="account-center-form" onSubmit={applyVerification}>
        <label className="field-label">Verification category</label>
        <select className="text-field" value={verificationType} onChange={e => setVerificationType(e.target.value)}>{verificationTypes.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
        <label className="field-label">Legal name (private)</label><input className="text-field" value={legalName} maxLength={160} onChange={e => setLegalName(e.target.value)} />
        <label className="field-label">Public or organisation name</label><input className="text-field" value={publicName} maxLength={160} onChange={e => setPublicName(e.target.value)} />
        <label className="field-label">Official HTTPS evidence URL (optional)</label><input className="text-field" type="url" value={evidenceUrl} maxLength={1000} onChange={e => setEvidenceUrl(e.target.value)} placeholder="https://…" />
        <label className="field-label">Application statement</label><textarea className="text-area" rows={4} minLength={20} maxLength={3000} required value={statement} onChange={e => setStatement(e.target.value)} />
        <label className="field-label">Supporting document (optional · PDF/JPG/PNG · max 10 MB)</label>
        <select className="text-field" value={documentKind} onChange={e => setDocumentKind(e.target.value)}><option value="supporting_document">Supporting document</option><option value="government_id">Government identity document</option><option value="business_registration">Business registration</option><option value="brand_authority">Brand authority</option><option value="organisation_authority">Organisation authority</option></select>
        <input className="text-field" type="file" accept="image/jpeg,image/png,application/pdf" onChange={e => setDocumentFile(e.target.files?.[0] ?? null)} />
        <button className="button button-primary" disabled={busy} type="submit">{busy ? 'Submitting…' : 'Submit verification application'}</button>
      </form>
      <div className="phase12-history"><h3>Application history</h3>{verification.length ? verification.map(item => <article key={item.id}><strong>{item.verification_type} · {item.status}</strong><small>{new Date(item.created_at).toLocaleDateString()}</small>{item.review_note && <p>{item.review_note}</p>}{item.status === 'rejected' && <><textarea className="text-area" rows={2} placeholder="Explain your appeal (20–2,000 characters)" value={appealText[item.id] ?? ''} onChange={e => setAppealText(v => ({...v,[item.id]:e.target.value}))}/><button className="button button-outline" disabled={busy} onClick={() => void appealVerification(item.id)}>Appeal decision</button></>}</article>) : <p>No applications submitted.</p>}</div>
      <p className="phase12-privacy">Documents are stored in a private bucket, limited to the applicant and authorised review services. Never upload passwords, payment credentials or unrelated personal files. The reviewer access path is restricted to admin RPC workflows.</p>
    </section>

    <section className="panel-card phase12-panel">
      <span className="eyebrow">PROFESSIONAL BROADCASTING</span><h2>LIVE PRO</h2>
      <p className="studio-muted">LIVE PRO is an application-based broadcaster membership. It is not identity verification, and approval does not change verification status.</p>
      {membership && <div className="phase12-membership"><strong>{membership.level.toUpperCase()} · {membership.status.toUpperCase()}</strong><span>{membership.expires_at ? 'Renews/expires ' + new Date(membership.expires_at).toLocaleDateString() : 'No expiry date set'}</span><small>Permissions: {Object.keys(membership.permissions ?? {}).filter(k => membership.permissions[k]).join(', ') || 'Standard'}</small></div>}
      <form className="account-center-form" onSubmit={applyLivePro}>
        <label className="field-label">Requested membership level</label><select className="text-field" value={liveLevel} onChange={e => setLiveLevel(e.target.value)}>{liveLevels.map(level => <option key={level.value} value={level.value}>{level.label} — {level.detail}</option>)}</select>
        <label className="field-label">Broadcasting experience and intended use</label><textarea className="text-area" rows={4} minLength={20} maxLength={2000} required value={liveStatement} onChange={e => setLiveStatement(e.target.value)} />
        <button className="button button-primary" disabled={busy || Boolean(liveApplications.some(a => a.status === 'pending' || a.status === 'appealed'))} type="submit">{busy ? 'Submitting…' : 'Apply for LIVE PRO'}</button>
      </form>
      <div className="phase12-history"><h3>LIVE PRO applications</h3>{liveApplications.length ? liveApplications.map(item => <article key={item.id}><strong>{item.level.toUpperCase()} · {item.status}</strong><small>{new Date(item.created_at).toLocaleDateString()}</small>{item.review_note && <p>{item.review_note}</p>}{item.status === 'rejected' && <><textarea className="text-area" rows={2} placeholder="Explain your appeal (20–2,000 characters)" value={appealText[item.id] ?? ''} onChange={e => setAppealText(v => ({...v,[item.id]:e.target.value}))}/><button className="button button-outline" disabled={busy} onClick={() => void appealLivePro(item.id)}>Appeal decision</button></>}</article>) : <p>No LIVE PRO applications submitted.</p>}</div>
    </section>

    <section className="panel-card phase12-panel">
      <span className="eyebrow">SUPPORTER PROGRESSION</span><h2>Gifter badge collection</h2>
      <p className="studio-muted">Gifter tiers are based on the existing gift progression levels. They are not verification marks and do not grant LIVE PRO permissions.</p>
      <div className="phase12-tier-grid">{tiers.map(tier => <article className={tier.earned ? 'earned' : ''} key={tier.tier_key}><strong>{tier.display_name}</strong><span>Level {tier.minimum_gifter_level}</span><small>{tier.earned ? 'Earned' : 'Locked'}</small></article>)}</div>
      <h3>Community achievements — no spending required</h3>
      <div className="phase12-achievements">{achievements.map(item => <article key={item.achievement_key}><strong>{item.achievement_title}</strong><p>{item.achievement_description}</p><progress value={item.achievement_progress} max={item.achievement_target}/><small>{item.achievement_progress} / {item.achievement_target}{item.achievement_earned_at ? ' · Earned' : ''}</small></article>)}</div>
    </section>
    {error && <p className="account-center-error" role="alert">{error}</p>}
  </div>
}
