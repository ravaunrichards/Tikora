import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Props = { mode: 'verification' | 'livepro' }
type Verification = { id: string; user_id: string; verification_type: string; public_name: string | null; statement: string; evidence_url: string | null; status: string; created_at: string; document_count: number }
type LiveApplication = { id: string; user_id: string; level: string; status: string; statement: string; created_at: string; review_note: string | null }
type Document = { object_path: string; document_kind: string; mime_type: string; byte_size: number }
type LiveMembership = { user_id: string; username: string | null; display_name: string | null; level: string; status: string; expires_at: string | null; suspension_reason: string | null }

export default function Phase12Admin({ mode }: Props) {
  const [verification, setVerification] = useState<Verification[]>([])
  const [live, setLive] = useState<LiveApplication[]>([])
  const [memberships, setMemberships] = useState<LiveMembership[]>([])
  const [docs, setDocs] = useState<Record<string, Document[]>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState('pending')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!supabase) return
    const db = supabase as any
    setError('')
    if (mode === 'verification') {
      const { data, error: e } = await db.rpc('admin_list_tikora_verification_applications', { p_status: filter })
      if (e) { setError(e.message); return }
      const rows = (data ?? []) as Verification[]
      setVerification(rows)
      const results = await Promise.all(rows.map(async row => {
        const { data: d, error: de } = await db.from('tikora_verification_documents').select('object_path,document_kind,mime_type,byte_size').eq('application_id', row.id)
        return [row.id, de ? [] : (d ?? []) as Document[]] as const
      }))
      setDocs(Object.fromEntries(results))
    } else {
      const { data, error: e } = await (supabase as any).rpc('admin_list_tikora_live_pro_applications', { p_status: filter })
      if (e) setError(e.message)
      else setLive((data ?? []) as LiveApplication[])
      const { data: memberRows, error: memberError } = await db.rpc('admin_list_tikora_live_pro_memberships')
      if (memberError) setError(memberError.message)
      else setMemberships((memberRows ?? []) as LiveMembership[])
    }
  }, [mode, filter])

  useEffect(() => { void load() }, [load])

  async function review(id: string, approve: boolean) {
    if (!supabase || busy) return
    setBusy(id); setError(''); setNotice('')
    const rpc = mode === 'verification' ? 'admin_review_tikora_verification_application' : 'admin_review_tikora_live_pro_application'
    const args = mode === 'verification'
      ? { p_application_id: id, p_approve: approve, p_note: notes[id] ?? '' }
      : { p_application_id: id, p_approve: approve, p_note: notes[id] ?? '', p_expires_at: null }
    const { error: e } = await (supabase as any).rpc(rpc, args)
    if (e) setError(e.message)
    else { setNotice(approve ? 'Application approved.' : 'Application rejected.'); await load() }
    setBusy('')
  }

  async function changeMembership(userId: string, status: string) {
    if (!supabase || busy) return
    const db = supabase as any
    setBusy(userId); setError(''); setNotice('')
    const { error: e } = await db.rpc('admin_set_tikora_live_pro_status', { p_user_id: userId, p_status: status, p_reason: 'Admin Centre membership action' })
    if (e) setError(e.message)
    else { setNotice('LIVE PRO membership updated.'); await load() }
    setBusy('')
  }

  async function openDocument(doc: Document) {
    if (!supabase) return
    const db = supabase as any
    const { data, error: e } = await db.storage.from('tikora-verification-private').createSignedUrl(doc.object_path, 60)
    if (e || !data?.signedUrl) { setError(e?.message ?? 'Could not create a secure document link.'); return }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  const items = mode === 'verification' ? verification : live
  return <section className="vadmin">
    <header className="vadmin-header"><div><span className="vadmin-eyebrow">PHASE 12 · ADMIN REVIEW</span><h2>{mode === 'verification' ? 'Verification applications' : 'LIVE PRO applications'}</h2><p>{mode === 'verification' ? 'Review identity, creator, celebrity, business, brand and organisation applications. Private documents are only opened through short-lived signed links.' : 'Approve or reject professional broadcaster memberships independently from identity verification.'}</p></div><button type="button" onClick={() => void load()} disabled={Boolean(busy)}>↻ Refresh</button></header>
    <label className="field-label">Application status <select className="text-field" value={filter} onChange={e => setFilter(e.target.value)}><option value="pending">Pending</option><option value="appealed">Appealed</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All</option></select></label>
    {error && <div className="vadmin-alert error" role="alert">{error}</div>}{notice && <div className="vadmin-alert success" role="status">{notice}</div>}
    <div className="vadmin-list">
      {mode === 'verification' ? verification.map(item => <article className="vadmin-request" key={item.id}><div className="vadmin-request-top"><strong>{item.public_name || item.user_id} · {item.verification_type}</strong><span>{item.status}</span></div><p>{item.statement}</p>{item.evidence_url && <a href={item.evidence_url} target="_blank" rel="noreferrer">Open public evidence</a>}<p>{docs[item.id]?.length ?? 0} private document(s)</p>{(docs[item.id] ?? []).map(doc => <button key={doc.object_path} type="button" className="button button-outline" onClick={() => void openDocument(doc)}>Securely open {doc.document_kind} ({Math.ceil(doc.byte_size/1024)} KB)</button>)}{(item.status === 'pending' || item.status === 'appealed') && <><textarea className="text-area" rows={2} value={notes[item.id] ?? ''} onChange={e => setNotes(v => ({...v,[item.id]:e.target.value}))} placeholder="Review note"/><div className="vadmin-actions"><button className="button button-primary" disabled={Boolean(busy)} onClick={() => void review(item.id,true)}>Approve</button><button className="button button-outline" disabled={Boolean(busy)} onClick={() => void review(item.id,false)}>Reject</button></div></>}</article>) : live.map(item => <article className="vadmin-request" key={item.id}><div className="vadmin-request-top"><strong>{item.level.toUpperCase()} · {item.user_id}</strong><span>{item.status}</span></div><p>{item.statement}</p><small>{new Date(item.created_at).toLocaleString()}</small>{(item.status === 'pending' || item.status === 'appealed') && <><textarea className="text-area" rows={2} value={notes[item.id] ?? ''} onChange={e => setNotes(v => ({...v,[item.id]:e.target.value}))} placeholder="Review note"/><div className="vadmin-actions"><button className="button button-primary" disabled={Boolean(busy)} onClick={() => void review(item.id,true)}>Approve membership</button><button className="button button-outline" disabled={Boolean(busy)} onClick={() => void review(item.id,false)}>Reject</button></div></>}</article>)}
      {!items.length && <p className="vadmin-empty">No matching applications.</p>}
    </div>
    {mode === "livepro" && <section className="vadmin-panel"><h3>Membership management</h3><p>Active membership access is separate from identity verification. Suspend, reactivate, expire or revoke approved memberships.</p><div className="vadmin-list">{memberships.map(member => <article className="vadmin-request" key={member.user_id}><div className="vadmin-request-top"><strong>@{member.username || member.display_name || member.user_id} · {member.level.toUpperCase()}</strong><span>{member.status}</span></div><small>{member.expires_at ? "Expires " + new Date(member.expires_at).toLocaleDateString() : "No expiry date"}</small>{member.suspension_reason && <p>{member.suspension_reason}</p>}<div className="vadmin-actions"><button className="button button-outline" disabled={Boolean(busy)} onClick={() => void changeMembership(member.user_id,member.status === "active" ? "suspended" : "active")}>{member.status === "active" ? "Suspend" : "Reactivate"}</button><button className="button button-outline" disabled={Boolean(busy)} onClick={() => void changeMembership(member.user_id,"expired")}>Expire</button><button className="button button-outline" disabled={Boolean(busy)} onClick={() => void changeMembership(member.user_id,"revoked")}>Revoke</button></div></article>)}</div></section>}
    <p className="vadmin-footnote">All decisions are authorised server-side and written to the administrative audit log. LIVE PRO membership does not create or remove identity verification.</p>
  </section>
}
