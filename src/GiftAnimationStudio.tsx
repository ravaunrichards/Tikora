import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import type { Json } from './types/database.types'
import LiveGiftEffect from './LiveGiftEffect'

type GiftAsset = {
  id: string
  gift_id: string
  asset_type: '2d' | '3d' | 'cinematic' | 'fullscreen'
  asset_url: string
  preview_url: string | null
  animation_config: Json
  status: 'draft' | 'published' | 'archived'
  created_at: string
}

const emptyDraft = {
  gift_id: '',
  asset_type: '2d' as GiftAsset['asset_type'],
  asset_url: '',
  preview_url: '',
  animation_config: '{\n  "durationMs": 2400,\n  "easing": "ease-out",\n  "loop": false,\n  "soundEnabled": true\n}',
  status: 'draft' as GiftAsset['status'],
}

function validHttps(value: string) {
  try { return new URL(value).protocol === 'https:' } catch { return false }
}

export default function GiftAnimationStudio() {
  const [assets, setAssets] = useState<GiftAsset[]>([])
  const [giftOptions, setGiftOptions] = useState<Array<{ id: string; name: string; coin_cost: number }>>([])
  const [draft, setDraft] = useState(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const preview = useMemo(() => draft.preview_url.trim() || draft.asset_url.trim(), [draft.preview_url, draft.asset_url])
  const previewConfig = useMemo<Record<string, unknown>>(() => {
    try {
      const parsed: unknown = JSON.parse(draft.animation_config)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}
    } catch { return {} }
  }, [draft.animation_config])
  const previewDurationMs = Number(previewConfig.durationMs) || 4600
  const previewGiftName = giftOptions.find(gift => gift.id === draft.gift_id)?.name || 'Gift preview'

  const load = useCallback(async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    const [assetResult, giftResult] = await Promise.all([
      supabase.from('gift_assets')
        .select('id,gift_id,asset_type,asset_url,preview_url,animation_config,status,created_at')
        .order('updated_at', { ascending: false }).limit(100),
      supabase.from('gifts').select('id,name,coin_cost').eq('active', true).order('display_order', { ascending: true }).limit(500),
    ])
    if (assetResult.error) setError(assetResult.error.message)
    else setAssets((assetResult.data ?? []) as GiftAsset[])
    if (giftResult.error) setError(current => current || 'Gift catalogue could not be loaded: ' + giftResult.error.message)
    else setGiftOptions((giftResult.data ?? []) as Array<{ id: string; name: string; coin_cost: number }>)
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
    setError(''); setNotice('')
  }

  function reset() { setEditingId(null); setDraft(emptyDraft); setError(''); setNotice('') }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    if (!draft.gift_id.trim()) { setError('Enter the exact gift catalogue ID.'); setBusy(false); return }
    if (!validHttps(draft.asset_url.trim())) { setError('The asset URL must use HTTPS.'); setBusy(false); return }
    if (draft.preview_url.trim() && !validHttps(draft.preview_url.trim())) { setError('The preview URL must use HTTPS.'); setBusy(false); return }
    let animationConfig: Json
    try {
      const parsed: unknown = JSON.parse(draft.animation_config)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Animation settings must be a JSON object.')
      animationConfig = parsed as Json
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Animation settings contain invalid JSON.')
      setBusy(false); return
    }
    const { data, error: saveError } = await supabase.rpc('admin_save_gift_asset', {
      p_id: editingId,
      p_gift_id: draft.gift_id.trim(),
      p_asset_type: draft.asset_type,
      p_asset_url: draft.asset_url.trim(),
      p_preview_url: draft.preview_url.trim() || null,
      p_animation_config: animationConfig,
      p_status: draft.status,
    })
    if (saveError) setError(saveError.message)
    else { reset(); await load(); setNotice('Gift asset saved and financial audit entry recorded.') }
    setBusy(false)
  }

  return <section className="admin-content gift-studio">
    <header className="gift-studio-header">
      <div><span className="gift-studio-eyebrow">TIKORA CREATOR ECONOMY</span><h2>Gift Animation Studio</h2>
        <p>Manage approved 2D, 3D, cinematic and fullscreen gift assets. Saving and publishing are protected by the server-side administrator check and audit log.</p></div>
      <button type="button" className="gift-studio-secondary" onClick={() => void load()} disabled={loading || busy}>Refresh assets</button>
    </header>
    {error && <p className="gift-studio-alert error" role="alert">{error}</p>}
    {notice && <p className="gift-studio-alert success" role="status">{notice}</p>}
    <div className="gift-studio-layout">
      <form className="gift-studio-panel" onSubmit={(event) => void save(event)}>
        <div className="gift-studio-panel-title"><h3>{editingId ? 'Edit gift animation' : 'Create gift animation'}</h3>{editingId && <button type="button" className="gift-studio-secondary" onClick={reset}>New asset</button>}</div>
        <label>Gift catalogue item<select required value={draft.gift_id} onChange={e => setDraft(v => ({...v,gift_id:e.target.value}))}><option value="">Choose an active gift</option>{giftOptions.map(gift => <option key={gift.id} value={gift.id}>{gift.name} · {Number(gift.coin_cost).toLocaleString()} coins</option>)}</select></label>
        <label>Animation format<select value={draft.asset_type} onChange={e => setDraft(v => ({...v,asset_type:e.target.value as GiftAsset['asset_type']}))}>
          <option value="2d">2D animation</option><option value="3d">3D animation</option><option value="cinematic">Cinematic sequence</option><option value="fullscreen">Fullscreen effect</option>
        </select></label>
        <label>Asset URL (HTTPS)<input required type="url" value={draft.asset_url} onChange={e => setDraft(v => ({...v,asset_url:e.target.value}))} placeholder="https://cdn.example.com/gift-animation.webm (MP4/WebM or GIF/WebP/PNG/JPG)" /></label>
        <label>Preview URL (optional)<input type="url" value={draft.preview_url} onChange={e => setDraft(v => ({...v,preview_url:e.target.value}))} placeholder="https://cdn.example.com/gift-preview.webp" /></label>
        <label>Animation configuration (JSON)<textarea rows={7} spellCheck={false} value={draft.animation_config} onChange={e => setDraft(v => ({...v,animation_config:e.target.value}))} /></label>
        <label>Publication status<select value={draft.status} onChange={e => setDraft(v => ({...v,status:e.target.value as GiftAsset['status']}))}>
          <option value="draft">Draft — not available in LIVE</option><option value="published">Published — eligible for LIVE</option><option value="archived">Archived — hidden</option>
        </select></label>
        <div className="gift-studio-actions"><button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create asset'}</button><button type="button" className="gift-studio-secondary" onClick={reset} disabled={busy}>Reset</button></div>
        <small>Only HTTPS URLs are accepted. Use artwork and audio you own or are licensed to distribute. Publishing stores an approved asset configuration; it does not itself add renderer support or alter coin balances and payment records.</small>
      </form>
      <aside className="gift-studio-panel gift-studio-preview"><h3>LIVE renderer preview</h3><div className={'gift-studio-preview-stage type-' + draft.asset_type}>
        <LiveGiftEffect
          giftName={previewGiftName}
          emoji="🎁"
          asset={draft.asset_url.trim() ? {
            assetType: draft.asset_type,
            assetUrl: draft.asset_url.trim(),
            previewUrl: draft.preview_url.trim() || null,
            animationConfig: previewConfig,
          } : null}
          durationMs={previewDurationMs}
          detail="Gift Animation Studio preview"
        />
        <span className="gift-studio-preview-label">{draft.asset_type.toUpperCase()} · {draft.status.toUpperCase()}</span>
      </div><p>Preview uses the same muted LIVE renderer. Supported: MP4/WebM, GIF/WebP/PNG/JPG/AVIF. 3D-labelled effects use video presentation; GLB/USDZ model rendering is not available yet.</p></aside>
    </div>
    <div className="gift-studio-panel gift-studio-library"><div className="gift-studio-panel-title"><h3>Saved gift assets</h3><span>{assets.length} latest records</span></div>
      {loading ? <p>Loading saved assets…</p> : !assets.length ? <p>No gift animation assets have been saved yet.</p> :
        <div className="gift-studio-list">{assets.map(asset => <article key={asset.id}>
          <div className="gift-studio-thumb">{asset.preview_url || asset.asset_url ? <img src={asset.preview_url || asset.asset_url} alt="" loading="lazy" /> : '🎁'}</div>
          <div className="gift-studio-asset-info"><strong>{asset.gift_id}</strong><span>{asset.asset_type.toUpperCase()} · {asset.status.toUpperCase()}</span><small>{new Date(asset.created_at).toLocaleString()}</small></div>
          <button type="button" className="gift-studio-secondary" onClick={() => edit(asset)}>Edit</button>
        </article>)}</div>}
    </div>
  </section>
}
