import { useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { giftArtworkAsset, giftArtworkFallback, type Gift } from './data'
import { supabase } from './lib/supabase'
import './account-center.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type Props = {
  postId: string
  gifts: Gift[]
  session: Session | null
  onBalanceUpdated: (balance: number) => void
  onAuthRequired: () => void
  onNotify: (message: string) => void
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const quantities = [1, 5, 10, 20]

export default function VideoGiftTray({ postId, gifts, session, onBalanceUpdated, onAuthRequired, onNotify }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null)

  const canUsePost = UUID_PATTERN.test(postId)
  const filteredGifts = useMemo(() => {
    const query = search.trim().toLowerCase()
    return gifts.filter((gift) => !query || `${gift.name} ${gift.coins} ${gift.category ?? ''}`.toLowerCase().includes(query)).slice(0, 80)
  }, [gifts, search])

  function openTray() {
    if (!session) {
      onAuthRequired()
      return
    }
    if (!supabase || !canUsePost) {
      onNotify('Video gifts are available for published Tikora video posts after the account and database setup is complete.')
      return
    }
    setSelectedGift(null)
    setQuantity(1)
    setOpen(true)
  }

  async function sendGift() {
    if (!session || !supabase || !selectedGift || !canUsePost || busy) return
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('send_video_gift', {
        p_post_id: postId,
        p_gift_id: selectedGift.id,
        p_quantity: quantity,
      })
      if (error) throw error
      const result = (Array.isArray(data) ? data[0] : data) as { coins_remaining?: number; coins_spent?: number } | null
      if (!result || !Number.isFinite(Number(result.coins_remaining))) {
        throw new Error('Tikora did not confirm the wallet update. The gift was not shown as sent.')
      }
      onBalanceUpdated(Number(result.coins_remaining))
      onNotify(`${selectedGift.name} × ${quantity} sent to this video · ${Number(result.coins_spent ?? selectedGift.coins * quantity).toLocaleString()} coins`)
      setOpen(false)
      setSelectedGift(null)
    } catch (error) {
      onNotify('Video gift could not be sent: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="video-gift-trigger" onClick={openTray} disabled={!canUsePost} aria-label="Send a gift to this video">
        <span aria-hidden="true"><TikoraIcon3D name="gift" size={18} /></span> Video gift
      </button>
      {open && <div className="video-gift-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false) }}>
        <section className="video-gift-panel" role="dialog" aria-modal="true" aria-labelledby="video-gift-title">
          <div className="video-gift-heading">
            <div><span className="eyebrow">TIKORA VIDEO GIFTS</span><h2 id="video-gift-title">Support this creator</h2><p>Choose a gift from Tikora's existing catalogue.</p></div>
            <button type="button" className="modal-close" onClick={() => setOpen(false)} disabled={busy} aria-label="Close video gifts">×</button>
          </div>
          <label className="video-gift-search"><span>Search gifts</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Gift name or coin price" /></label>
          <div className="video-gift-grid">
            {filteredGifts.map((gift) => <button type="button" key={gift.id} className={selectedGift?.id === gift.id ? 'video-gift-card selected' : 'video-gift-card'} onClick={() => setSelectedGift(gift)}>
              <span className="video-gift-art"><img src={giftArtworkAsset(gift.id, gift.coins)} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = giftArtworkFallback(gift.id, gift.coins) }} /></span>
              <strong>{gift.name}</strong><small><TikoraIcon3D name="coin" size={14} /> {gift.coins.toLocaleString()} coins</small>
            </button>)}
            {!filteredGifts.length && <p className="studio-empty">No gifts match this search.</p>}
          </div>
          <div className="video-gift-footer">
            <div className="video-gift-quantity"><span>Quantity</span>{quantities.map((value) => <button type="button" key={value} className={quantity === value ? 'selected' : ''} onClick={() => setQuantity(value)}>{value}×</button>)}</div>
            <div className="video-gift-total"><span>Total</span><strong><TikoraIcon3D name="coin" size={17} /> {selectedGift ? (selectedGift.coins * quantity).toLocaleString() : '—'} coins</strong></div>
            <button type="button" className="button button-primary full-button" disabled={!selectedGift || busy} onClick={() => void sendGift()}>{busy ? 'Processing securely…' : selectedGift ? 'Send video gift' : 'Select a gift'}</button>
            <small>Video gifts use the same Tikora wallet and gift catalogue as LIVE gifts. Gift coins are not cash or a creator payout.</small>
          </div>
        </section>
      </div>}
    </>
  )
}
