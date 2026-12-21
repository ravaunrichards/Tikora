import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type GiftOption = { id: string; name: string; coin_cost: number }
type GiftAsset = {
  id: string
  gift_id: string
  asset_type: '2d' | '3d' | 'cinematic' | 'fullscreen'
  asset_url: string
  preview_url: string | null
  animation_config: Record<string, unknown>
  status: 'draft' | 'published' | 'archived'
  updated_at: string
}
type Draft = {
  gift_id: string
  asset_type: GiftAsset['asset_type']
  asset_url: string
  preview_url: string
  animation_config: string
  status: GiftAsset['status']
}
const emptyDraft: Draft = {
  gift_id: '', asset_type: '2d', asset_url: '', preview_url: '', animation_config: '{}', status: 'draft',
}

export default function GiftAnimationStudio() {
  const [gifts, setGifts] = useState<GiftOption[]>([])
  const [assets, setAssets] = useState<GiftAsset[]>([])
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true)
    setError('')
    const [giftResult, assetResult] = await Promise.all([
      supabase.from('gifts').select('id,name,coin_cost').order('display_order'),
      supabase.from('gift_assets' as any).select('id,gift_id,asset_type,asset_url,preview_url,animation_config,status,updated_at').order('updated_at', { ascending: false }),
    ])
    if (giftResult.error) setError(giftResult.error.message)
    else setGifts((giftResult.data ?? []) as GiftOption[])
    if (assetResult.error) setError((current) => current || assetResult.error.message)
    else setAssets((assetResult.data ?? []) as unknown as GiftAsset[])
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  function edit(asset: GiftAsset) {
    setEditingId(asset.id)
    setDraft({
      gift_id: asset.gift_id,
      asset_type: asset.asset_type,
      asset_url: asset.asset_url,
      preview_url: asset.preview_url ?? '',
      animation_config: JSON.stringify(asset.animation_config ?? {}, null, 2),
      status: asset.status,
    })
    setError('')
    setNotice('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    let animationConfig: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(draft.animation_config || '{}')
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Animation settings must be a JSON object.')
      animationConfig = parsed as Record<string, unknown>
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Animation settings are invalid JSON.')
      return
    }
    if (!draft.asset_url.startsWith('https://') || (draft.preview_url && !draft.preview_url.startsWith('https://'))) {
      setError('Asset and preview URLs must use HTTPS.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    const { error: saveError } = await (supabase as any).rpc('admin_save_gift_asset', {
      p_id: editingId,
      p_gift_id: draft.gift_id,
      p_asset_type: draft.asset_type,
      p_asset_url: draft.asset_url.trim(),
      p_preview_url: draft.preview_url.trim() || null,
      p_animation_config: animationConfig,
      p_status: draft.status,
    })
    if (saveError) setError(saveError.message)
    else {
      setNotice('Gift animation asset saved.')
      setEditingId(null)
      setDraft({ ...emptyDraft, gift_id: gifts[0]?.id ?? '' })
      await load()
    }
    setBusy(false)
  }

  const previewUrl = draft.preview_url || draft.asset_url
  const videoPreview = /\.(mp4|webm|mov)(\?|$)/i.test(previewUrl)

  return <div className="admin-content">
    <div className="admin-section-title"><div><h2>Gift Animation Studio</h2><p>Manage 2D, 3D, cinematic and fullscreen gift assets. New assets stay in draft until explicitly published.</p></div></div>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    <div className="admin-note"><strong>Publishing safety</strong><span>Only HTTPS-hosted media is accepted. Preview assets here before publishing; the catalogue remains unchanged until a published asset is selected by the gifting renderer.</span></div>
    <div className="wallet-admin-panel">
      <h3>{editingId ? 'Edit gift animation' : 'Create gift animation'}</h3>
      <form className="wallet-admin-form" onSubmit={save}>
        <label>Gift<select required value={draft.gift_id} onChange={event => setDraft({ ...draft, gift_id: event.target.value })}><option value="">Choose a gift</option>{gifts.map(gift => <option key={gift.id} value={gift.id}>{gift.name} · {gift.coin_cost.toLocaleString()} coins</option>)}</select></label>
        <label>Animation format<select value={draft.asset_type} onChange={event => setDraft({ ...draft, asset_type: event.target.value as Draft['asset_type'] })}><option value="2d">2D animation</option><option value="3d">3D animation</option><option value="cinematic">Cinematic animation</option><option value="fullscreen">Fullscreen effect</option></select></label>
        <label>Asset URL (HTTPS)<input required type="url" value={draft.asset_url} onChange={event => setDraft({ ...draft, asset_url: event.target.value })} placeholder="https://cdn.example.com/gift.webm" /></label>
        <label>Preview URL (optional)<input type="url" value={draft.preview_url} onChange={event => setDraft({ ...draft, preview_url: event.target.value })} placeholder="https://cdn.example.com/preview.webp" /></label>
        <label>Animation configuration (JSON)<textarea rows={5} value={draft.animation_config} onChange={event => setDraft({ ...draft, animation_config: event.target.value })} /></label>
        <label>Status<select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Draft['status'] })}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
        <div className="wallet-admin-actions"><button type="submit" disabled={busy || !draft.gift_id || !draft.asset_url}>{busy ? 'Saving…' : editingId ? 'Save animation' : 'Create animation'}</button>{editingId && <button type="button" className="secondary" disabled={busy} onClick={() => { setEditingId(null); setDraft(emptyDraft) }}>Cancel</button>}</div>
      </form>
      {previewUrl && <div className="admin-note"><strong>Asset preview</strong>{videoPreview ? <video controls playsInline preload="metadata" src={previewUrl} style={{ width: '100%', maxHeight: 360, borderRadius: 12 }} /> : <img src={previewUrl} alt="Gift animation preview" style={{ width: '100%', maxHeight: 360, objectFit: 'contain', borderRadius: 12 }} />}</div>}
    </div>
    <div className="wallet-admin-panel">
      <h3>Published and draft assets</h3>
      {loading ? <div className="admin-loading">Loading gift assets…</div> : assets.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Gift</th><th>Format</th><th>Status</th><th>Updated</th><th>Action</th></tr></thead><tbody>{assets.map(asset => <tr key={asset.id}><td>{gifts.find(gift => gift.id === asset.gift_id)?.name ?? asset.gift_id}</td><td>{asset.asset_type}</td><td><span className={'admin-status ' + asset.status}>{asset.status}</span></td><td>{new Date(asset.updated_at).toLocaleString()}</td><td><button type="button" className="admin-row-action" onClick={() => edit(asset)}>Edit</button></td></tr>)}</tbody></table></div> : <div className="admin-empty">No gift animation assets have been configured.</div>}
    </div>
  </div>
}
