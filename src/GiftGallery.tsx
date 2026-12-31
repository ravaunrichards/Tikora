import { useMemo, useState } from 'react'
import { giftArtworkAsset, giftArtworkFallback, giftModelAsset, type Gift } from './data'
import Tikora3DModelViewer from './Tikora3DModelViewer'
import './gift-gallery.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type GiftGalleryProps = {
  gifts: Gift[]
  favorites: string[]
  loading: boolean
  error: string
  hasActiveLive: boolean
  onToggleFavorite: (giftId: string) => void
  onSendGift: (gift: Gift, quantity: number) => void | Promise<void>
  onOpenLive: () => void
}

type SortMode = 'featured' | 'price-low' | 'price-high' | 'name'

const quantityOptions = [1, 5, 10, 20, 99]

function formatCoins(value: number) {
  return value.toLocaleString()
}

export default function GiftGallery({
  gifts,
  favorites,
  loading,
  error,
  hasActiveLive,
  onToggleFavorite,
  onSendGift,
  onOpenLive,
}: GiftGalleryProps) {
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all')
  const [activeBand, setActiveBand] = useState('All price bands')
  const [activeTier, setActiveTier] = useState('All tiers')
  const [sortMode, setSortMode] = useState<SortMode>('featured')
  const [visibleLimit, setVisibleLimit] = useState(60)
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null)
  const [quantity, setQuantity] = useState(1)

  const priceBands = useMemo(
    () => Array.from(new Set(gifts.map((gift) => gift.category).filter((value): value is string => Boolean(value))))
      .sort((a, b) => {
        const priceA = Number.parseInt(a.replace(/[^0-9]/g, ''), 10)
        const priceB = Number.parseInt(b.replace(/[^0-9]/g, ''), 10)
        return (Number.isFinite(priceA) ? priceA : Number.MAX_SAFE_INTEGER) -
          (Number.isFinite(priceB) ? priceB : Number.MAX_SAFE_INTEGER)
      }),
    [gifts],
  )

  const filteredGifts = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const rows = gifts.filter((gift) => {
      if (activeTab === 'favorites' && !favorites.includes(gift.id)) return false
      if (activeBand !== 'All price bands' && gift.category !== activeBand) return false
      if (activeTier !== 'All tiers' && gift.tier !== activeTier) return false
      if (needle && !`${gift.name} ${gift.coins} ${gift.category ?? ''} ${gift.tier}`.toLowerCase().includes(needle)) return false
      return true
    })

    if (sortMode === 'price-low') rows.sort((a, b) => a.coins - b.coins || a.name.localeCompare(b.name))
    if (sortMode === 'price-high') rows.sort((a, b) => b.coins - a.coins || a.name.localeCompare(b.name))
    if (sortMode === 'name') rows.sort((a, b) => a.name.localeCompare(b.name))
    return rows
  }, [gifts, favorites, activeTab, activeBand, activeTier, search, sortMode])

  const visibleGifts = filteredGifts.slice(0, visibleLimit)
  const signatureGifts = useMemo(() => ["Enigmatic Creed", "Guardian's Pledge"]
    .map((name) => gifts.find((gift) => gift.name.toLowerCase() === name.toLowerCase()))
    .filter((gift): gift is Gift => Boolean(gift)), [gifts])

  function resetAndSet<T>(setter: (value: T) => void, value: T) {
    setter(value)
    setVisibleLimit(60)
  }

  function openGift(gift: Gift) {
    setSelectedGift(gift)
    setQuantity(1)
  }

  function sendSelectedGift() {
    if (!selectedGift) return
    if (!hasActiveLive) {
      setSelectedGift(null)
      onOpenLive()
      return
    }
    void onSendGift(selectedGift, quantity)
    setSelectedGift(null)
  }

  return (
    <section className="gift-gallery-page">
      <div className="gift-gallery-hero">
        <div className="gift-gallery-hero-copy">
          <span className="gift-gallery-eyebrow">TIKORA LIVE COLLECTION</span>
          <h1>Gift Gallery</h1>
          <p>Explore the gifts viewers can send during Tikora LIVE. Browse the catalogue, save favourites and check coin values.</p>
          <div className="gift-gallery-hero-stats">
            <span><strong>{gifts.length.toLocaleString()}</strong> catalogue gifts</span>
            <span><strong>{priceBands.length || 6}</strong> price bands</span>
            <span><strong>{favorites.length.toLocaleString()}</strong> saved favourites</span>
          </div>
        </div>
      </div>

      {signatureGifts.length > 0 && <section className="gift-gallery-signature">
        <div className="gift-gallery-signature-heading">
          <div><span className="gift-gallery-eyebrow">FEATURED REFERENCE GIFTS</span><h2>Enigma & Guardian collection</h2><p>Two named gifts from your reference catalogue.</p></div>
          <span><TikoraIcon3D name="coin" size={16} /> 4,999 coins each</span>
        </div>
        <div className="gift-gallery-signature-grid">
          {signatureGifts.map((gift) => <button type="button" className="gift-gallery-signature-card" key={gift.id} onClick={() => openGift(gift)}>
            <div className="gift-gallery-signature-art"><img src={giftArtworkAsset(gift.id, gift.coins)} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = giftArtworkFallback(gift.id, gift.coins) }} /></div>
            <span><strong>{gift.name}</strong><small>{formatCoins(gift.coins)} coins · {gift.tier}</small></span>
            <i>View gift →</i>
          </button>)}
        </div>
      </section>}

      <div className="gift-gallery-toolbar">
        <div className="gift-gallery-tabs" role="tablist" aria-label="Gift gallery collection">
          <button type="button" role="tab" aria-selected={activeTab === 'all'} className={activeTab === 'all' ? 'active' : ''} onClick={() => resetAndSet(setActiveTab, 'all')}>All gifts</button>
          <button type="button" role="tab" aria-selected={activeTab === 'favorites'} className={activeTab === 'favorites' ? 'active' : ''} onClick={() => resetAndSet(setActiveTab, 'favorites')}><TikoraIcon3D name="star" size={16} /> Favorites</button>
        </div>
        <label className="gift-gallery-search">
          <span aria-hidden="true"><TikoraIcon3D name="search" size={19} /></span>
          <input value={search} onChange={(event) => { setSearch(event.target.value); setVisibleLimit(60) }} placeholder="Search gift name or coin price" aria-label="Search gifts" />
          {search && <button type="button" onClick={() => { setSearch(''); setVisibleLimit(60) }} aria-label="Clear search">×</button>}
        </label>
        <label className="gift-gallery-sort">
          <span>Sort</span>
          <select value={sortMode} onChange={(event) => resetAndSet(setSortMode, event.target.value as SortMode)}>
            <option value="featured">Featured order</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </label>
      </div>

      <div className="gift-gallery-filters">
        <label>
          <span>Price band</span>
          <select value={activeBand} onChange={(event) => resetAndSet(setActiveBand, event.target.value)}>
            <option>All price bands</option>
            {priceBands.map((band) => <option key={band} value={band}>{band}</option>)}
          </select>
        </label>
        <label>
          <span>Gift tier</span>
          <select value={activeTier} onChange={(event) => resetAndSet(setActiveTier, event.target.value)}>
            <option>All tiers</option>
            <option>Starter</option>
            <option>Classic</option>
            <option>Premium</option>
            <option>Elite</option>
          </select>
        </label>
        <p>{filteredGifts.length.toLocaleString()} matching gifts</p>
      </div>

      {loading && <div className="gift-gallery-state">Loading Tikora's gift catalogue…</div>}
      {error && <div className="gift-gallery-state gift-gallery-error">{error}</div>}
      {!loading && !error && !filteredGifts.length && (
        <div className="gift-gallery-state">No gifts match these filters. Try another search or price band.</div>
      )}

      {!loading && !error && filteredGifts.length > 0 && (
        <>
          <div className="gift-gallery-grid">
            {visibleGifts.map((gift) => (
              <article className="gift-gallery-card" key={gift.id}>
                <button type="button" className="gift-gallery-card-main" onClick={() => openGift(gift)} aria-label={`View ${gift.name}, ${formatCoins(gift.coins)} coins`}>
                  <span className="gift-gallery-art">
                    <img src={giftArtworkAsset(gift.id, gift.coins)} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = giftArtworkFallback(gift.id, gift.coins) }} />
                  </span>
                  <strong title={gift.name}>{gift.name}</strong>
                  <span className="gift-gallery-price"><TikoraIcon3D name="coin" size={14} /> {formatCoins(gift.coins)}</span>
                  <small>{gift.category || gift.tier}</small>
                </button>
                <button type="button" className={favorites.includes(gift.id) ? 'gift-gallery-favorite active' : 'gift-gallery-favorite'} onClick={() => onToggleFavorite(gift.id)} aria-label={favorites.includes(gift.id) ? `Remove ${gift.name} from favorites` : `Save ${gift.name} to favorites`} aria-pressed={favorites.includes(gift.id)}>
                  <TikoraIcon3D name="star" size={18} />
                </button>
              </article>
            ))}
          </div>
          {visibleGifts.length < filteredGifts.length && (
            <button type="button" className="gift-gallery-load-more" onClick={() => setVisibleLimit((limit) => Math.min(limit + 60, filteredGifts.length))}>
              Load more gifts · {(filteredGifts.length - visibleGifts.length).toLocaleString()} remaining
            </button>
          )}
        </>
      )}

      <p className="gift-gallery-footnote">Original TIKORA gift artwork is generated from the TIKORA catalogue identity. Coin values are virtual gift-coin prices, not cash values.</p>

      {selectedGift && (
        <div className="gift-gallery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedGift(null) }}>
          <section className="gift-gallery-detail" role="dialog" aria-modal="true" aria-labelledby="gift-gallery-detail-title">
            <button type="button" className="gift-gallery-detail-close" onClick={() => setSelectedGift(null)} aria-label="Close gift details">×</button>
            <div className="gift-gallery-detail-art">
              <Tikora3DModelViewer
                src={giftModelAsset(selectedGift.id)}
                posterUrl={giftArtworkAsset(selectedGift.id, selectedGift.coins)}
                alt={selectedGift.name + ' TIKORA concept model'}
                className="gift-gallery-detail-model"
              />
            </div>
            <p className="gift-gallery-prototype-note">Interactive 3D concept preview · one of five original TIKORA prototypes, not a final gift-specific model.</p>
            <span className="gift-gallery-eyebrow">GIFT DETAILS</span>
            <h2 id="gift-gallery-detail-title">{selectedGift.name}</h2>
            <p className="gift-gallery-detail-price"><TikoraIcon3D name="coin" size={15} /> {formatCoins(selectedGift.coins)} coins</p>
            <div className="gift-gallery-detail-meta"><span>{selectedGift.category || 'Uncategorised'}</span><span>{selectedGift.tier} tier</span></div>
            <label className="gift-gallery-quantity">
              <span>Quantity</span>
              <div>{quantityOptions.map((option) => <button type="button" key={option} className={quantity === option ? 'selected' : ''} onClick={() => setQuantity(option)}>×{option}</button>)}</div>
            </label>
            <div className="gift-gallery-total"><span>Total</span><strong><TikoraIcon3D name="coin" size={15} /> {formatCoins(selectedGift.coins * quantity)}</strong></div>
            <button type="button" className="gift-gallery-send" onClick={sendSelectedGift}>{hasActiveLive ? 'Send during current LIVE' : 'Open LIVE to send this gift'} <span>→</span></button>
            
            <p className="gift-gallery-detail-note">Sending a gift uses Tikora's existing secure LIVE wallet transaction. This gallery does not process coin purchases or cash payouts.</p>
          </section>
        </div>
      )}
    </section>
  )
}
