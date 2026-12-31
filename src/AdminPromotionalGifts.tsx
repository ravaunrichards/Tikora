import { useCallback, useEffect, useMemo, useState } from 'react'
import { giftArtworkAsset, giftArtworkFallback } from './data'
import { supabase } from './lib/supabase'
import './admin-promotional-gifts.css'

type Wallet = { coins: number; promotional_coins: number; purchased_coins: number }
type Recipient = {
  user_id: string; username: string | null; display_name: string | null; avatar_url: string | null
  account_status: string; admin_role: string | null; created_at: string; wallet_coins: number
}
type Gift = { id: string; name: string; emoji: string; coin_cost: number; tier: string; category: string }
const RESERVE_LIMIT = 1_000_000_000_000_000

function coins(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Number(value || 0))
}

export default function AdminPromotionalGifts() {
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [activeUserCount, setActiveUserCount] = useState(0)
  const [bulkCoins, setBulkCoins] = useState(100)
  const [bulkNote, setBulkNote] = useState('')
  const [gifts, setGifts] = useState<Gift[]>([])
  const [recipientSearch, setRecipientSearch] = useState('')
  const [status, setStatus] = useState('active')
  const [sort, setSort] = useState('newest')
  const [selectedRecipient, setSelectedRecipient] = useState<Recipient | null>(null)
  const [giftSearch, setGiftSearch] = useState('')
  const [giftCategory, setGiftCategory] = useState('all')
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadWalletAndGifts = useCallback(async () => {
    if (!supabase) return
    const [walletResult, giftResult] = await Promise.all([
      supabase.from('wallets').select('coins,promotional_coins,purchased_coins').maybeSingle(),
      supabase.from('gifts').select('id,name,emoji,coin_cost,tier,category').eq('active', true).order('coin_cost', { ascending: true }).limit(300),
    ])
    if (walletResult.error) throw walletResult.error
    if (giftResult.error) throw giftResult.error
    setWallet((walletResult.data ?? { coins: 0, promotional_coins: 0, purchased_coins: 0 }) as Wallet)
    setGifts((giftResult.data ?? []) as Gift[])
  }, [])

  const loadRecipients = useCallback(async () => {
    if (!supabase) return
    const { data, error: resultError } = await supabase.rpc('admin_search_gift_recipients', {
      p_search: recipientSearch.trim() || null, p_status: status, p_limit: 100, p_offset: 0,
    })
    if (resultError) throw resultError
    const rows = (data ?? []) as Recipient[]
    setRecipients(rows)
    if (selectedRecipient && !rows.some(row => row.user_id === selectedRecipient.user_id)) setSelectedRecipient(null)
  }, [recipientSearch, status, selectedRecipient?.user_id])

  const loadActiveUserCount = useCallback(async () => {
    if (!supabase) return
    const { data, error: resultError } = await supabase.rpc('admin_count_active_promotional_coin_recipients')
    if (resultError) throw resultError
    setActiveUserCount(Number(data ?? 0))
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadWalletAndGifts(), loadRecipients(), loadActiveUserCount()])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load promotional gifting data.')
    } finally {
      setLoading(false)
    }
  }, [loadWalletAndGifts, loadRecipients, loadActiveUserCount])

  useEffect(() => { void refresh() }, [refresh])

  const categories = useMemo(() => ['all', ...Array.from(new Set(gifts.map(gift => gift.category || gift.tier).filter(Boolean)))], [gifts])
  const filteredRecipients = useMemo(() => {
    const rows = [...recipients]
    if (sort === 'username') rows.sort((a,b) => (a.username || '').localeCompare(b.username || ''))
    if (sort === 'highest-balance') rows.sort((a,b) => b.wallet_coins-a.wallet_coins)
    return rows
  }, [recipients, sort])
  const filteredGifts = useMemo(() => gifts.filter(gift => {
    const q = giftSearch.trim().toLowerCase()
    const matchesSearch = !q || `${gift.name} ${gift.coin_cost} ${gift.tier} ${gift.category}`.toLowerCase().includes(q)
    const matchesCategory = giftCategory === 'all' || (gift.category || gift.tier) === giftCategory
    return matchesSearch && matchesCategory
  }), [gifts, giftSearch, giftCategory])
  const total = selectedGift ? selectedGift.coin_cost * quantity : 0
  const canSend = Boolean(selectedRecipient && selectedGift && selectedRecipient.account_status === 'active' && wallet && wallet.promotional_coins >= total && total > 0)
  const bulkTotal = activeUserCount * bulkCoins
  const canSendBulk = Boolean(wallet && activeUserCount > 0 && Number.isSafeInteger(bulkCoins) && bulkCoins >= 1 && bulkCoins <= 1000000000 && bulkTotal <= wallet.promotional_coins)

  async function refillReserve() {
    if (!supabase || busy) return
    if (!window.confirm('Refill the official Tikora Administrator promotional wallet to 1,000,000,000,000,000 coins? This is a non-cash promotional balance and will be recorded in the audit ledger.')) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_refill_promotional_coin_reserve')
      if (rpcError) throw rpcError
      const result = (Array.isArray(data) ? data[0] : data) as { coins: number; promotional_coins: number; credited: number } | null
      await loadWalletAndGifts()
      setNotice(result?.credited ? `Promotional reserve refilled by ${coins(result.credited)} coins.` : 'Promotional reserve is already at its maximum balance.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Promotional reserve refill failed.')
    } finally { setBusy(false) }
  }

  async function sendPromotionalCoinsToAll() {
    if (!supabase || !canSendBulk || busy) return
    const message = `Send ${coins(bulkCoins)} promotional coins to all ${coins(activeUserCount)} active users? Total reserve cost: ${coins(bulkTotal)} coins. This cannot be undone.`
    if (!window.confirm(message)) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_send_promotional_coins_to_all', {
        p_campaign_id: crypto.randomUUID(),
        p_coins_per_user: bulkCoins,
        p_note: bulkNote.trim() || null,
      })
      if (rpcError) throw rpcError
      const result = data as { recipient_count: number; coins_per_user: number; total_coins: number; already_processed?: boolean } | null
      if (!result) throw new Error('The database did not confirm the promotional coin campaign.')
      setNotice(result.already_processed
        ? `This campaign was already processed: ${coins(result.recipient_count)} users received ${coins(result.coins_per_user)} coins each.`
        : `Successfully credited ${coins(result.coins_per_user)} promotional coins to ${coins(result.recipient_count)} active users. Total distributed: ${coins(result.total_coins)} coins.`)
      setBulkNote('')
      await Promise.all([loadWalletAndGifts(), loadRecipients(), loadActiveUserCount()])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The promotional coin campaign could not be completed.')
    } finally { setBusy(false) }
  }

  async function sendGift() {
    if (!supabase || !canSend || !selectedRecipient || !selectedGift || busy) return
    const recipientName = selectedRecipient.display_name || selectedRecipient.username || 'this user'
    if (!window.confirm(`Send ${quantity} × ${selectedGift.name} (${coins(total)} coins) to @${selectedRecipient.username || recipientName}?`)) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_send_direct_gift', {
        p_recipient_id: selectedRecipient.user_id, p_gift_id: selectedGift.id,
        p_quantity: quantity, p_note: note.trim() || null,
      })
      if (rpcError) throw rpcError
      const result = data as { gift_name: string; quantity: number; coins_spent: number; coins_remaining: number } | null
      if (!result) throw new Error('The database did not confirm the gift transaction.')
      setNotice(`${result.quantity} × ${result.gift_name} sent to @${selectedRecipient.username || recipientName}. ${coins(result.coins_spent)} coins spent.`)
      setSelectedGift(null); setQuantity(1); setNote('')
      await Promise.all([loadWalletAndGifts(), loadRecipients()])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The gift could not be sent.')
    } finally { setBusy(false) }
  }

  return <section className="apg-content">
    <header className="apg-header">
      <div><span className="apg-eyebrow">OFFICIAL ACCOUNT · PROMOTIONAL WALLET</span><h2>Promotional Coins & Gift Management</h2><p>Manage the Tikora Administrator coin reserve and send official gifts directly to members.</p></div>
      <button type="button" className="apg-refresh" onClick={() => void refresh()} disabled={busy || loading}>↻ Refresh</button>
    </header>
    {error && <div className="apg-alert error" role="alert">{error}</div>}
    {notice && <div className="apg-alert success" role="status">{notice}</div>}
    <div className="apg-wallet-grid">
      <article className="apg-balance-card"><span>Available coins</span><strong>{coins(wallet?.coins ?? 0)}</strong><small>Spendable balance in the official administrator wallet</small></article>
      <article className="apg-balance-card"><span>Promotional coins</span><strong>{coins(wallet?.promotional_coins ?? 0)}</strong><small>Non-cash promotional coin balance</small></article>
      <article className="apg-balance-card"><span>Reserve target</span><strong>{coins(RESERVE_LIMIT)}</strong><small>Maximum promotional reserve for the official admin account</small></article>
    </div>
    <div className="apg-reserve-bar">
      <div><strong>Administrator promotional reserve</strong><p>Refill restores the promotional bucket to its configured maximum without changing purchased coins.</p></div>
      <button type="button" onClick={() => void refillReserve()} disabled={busy || loading || (wallet?.promotional_coins ?? 0) >= RESERVE_LIMIT}>{busy ? 'Processing…' : 'Refill to maximum'}</button>
    </div>

    <section className="apg-panel apg-bulk-panel">
      <div className="apg-panel-heading"><div><h3>Send promotional coins to all users</h3><p>Run a platform-wide coin campaign from the official promotional reserve.</p></div><span>{coins(activeUserCount)} eligible users</span></div>
      <div className="apg-bulk-summary">
        <div><span>Eligible recipients</span><strong>{coins(activeUserCount)}</strong><small>Active accounts only; the sending administrator is excluded.</small></div>
        <div><span>Promotional reserve</span><strong>{coins(wallet?.promotional_coins ?? 0)}</strong><small>Purchased coins are never used.</small></div>
        <div><span>Campaign total</span><strong>{coins(bulkTotal)}</strong><small>{coins(bulkCoins)} coins × {coins(activeUserCount)} users</small></div>
      </div>
      <div className="apg-bulk-fields">
        <label>Coins per user<input type="number" min={1} max={1000000000} step={1} value={bulkCoins} onChange={event => setBulkCoins(Number(event.target.value || 0))} /></label>
        <label>Campaign note (optional)<input maxLength={240} value={bulkNote} onChange={event => setBulkNote(event.target.value)} placeholder="e.g. Tikora launch celebration" /></label>
      </div>
      {bulkTotal > (wallet?.promotional_coins ?? 0) && <p className="apg-insufficient">The campaign requires more promotional coins than the available reserve.</p>}
      {activeUserCount === 0 && <p className="apg-footnote">There are currently no eligible active member accounts. The campaign will remain unavailable until users are eligible.</p>}
      <button type="button" className="apg-send-button apg-bulk-button" onClick={() => void sendPromotionalCoinsToAll()} disabled={!canSendBulk || busy || loading}>{busy ? 'Processing platform-wide campaign…' : 'Send promotional coins to all active users'}</button>
      <small className="apg-footnote">Each eligible user receives the same amount in their promotional wallet, a wallet ledger entry and an in-app notification. Banned, deactivated and suspended accounts are excluded. Campaign IDs prevent duplicate credits if a request is retried.</small>
    </section>

    <div className="apg-workspace">
      <section className="apg-panel">
        <div className="apg-panel-heading"><div><h3>1. Select recipient</h3><p>Find a member by username or display name, then select their account.</p></div><span>{filteredRecipients.length} results</span></div>
        <div className="apg-filters">
          <label className="apg-search">Search members<input value={recipientSearch} onChange={event => setRecipientSearch(event.target.value)} placeholder="Search username or name…" /></label>
          <label>Account status<select value={status} onChange={event => setStatus(event.target.value)}><option value="active">Active only</option><option value="all">All accounts</option><option value="deactivated">Deactivated</option><option value="banned">Banned</option></select></label>
          <label>Sort by<select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest members</option><option value="username">Username A–Z</option><option value="highest-balance">Highest coin balance</option></select></label>
        </div>
        <div className="apg-recipient-list">
          {filteredRecipients.map(recipient => <button type="button" key={recipient.user_id} className={selectedRecipient?.user_id === recipient.user_id ? 'apg-recipient selected' : 'apg-recipient'} onClick={() => setSelectedRecipient(recipient)} disabled={recipient.account_status !== 'active' || recipient.username === 'tikora.administrator'}>
            <span className="apg-avatar">{recipient.avatar_url ? <img src={recipient.avatar_url} alt="" /> : (recipient.display_name || recipient.username || 'T').slice(0,1).toUpperCase()}</span>
            <span className="apg-recipient-copy"><strong>{recipient.display_name || 'Tikora member'}</strong><small>@{recipient.username || 'username unavailable'} · {recipient.account_status}</small></span>
            {recipient.admin_role && <span className="apg-role">{recipient.admin_role.replace('_',' ')}</span>}
            <span className="apg-member-balance">{coins(recipient.wallet_coins)} coins</span>
            <span className="apg-select-indicator">{selectedRecipient?.user_id === recipient.user_id ? 'Selected' : 'Select'}</span>
          </button>)}
          {!filteredRecipients.length && <div className="apg-empty">{loading ? 'Loading members…' : 'No accounts match these filters.'}</div>}
        </div>
        <small className="apg-footnote">Inactive and banned accounts are shown only when selected in the filters; the database will reject gifts to restricted accounts. The official administrator account cannot receive its own gifts.</small>
      </section>

      <section className="apg-panel">
        <div className="apg-panel-heading"><div><h3>2. Choose a gift</h3><p>Browse the existing Tikora gift catalogue.</p></div><span>{filteredGifts.length} gifts</span></div>
        <div className="apg-gift-filters">
          <label>Search gifts<input value={giftSearch} onChange={event => setGiftSearch(event.target.value)} placeholder="Gift name or coin price…" /></label>
          <label>Category<select value={giftCategory} onChange={event => setGiftCategory(event.target.value)}>{categories.map(category => <option key={category} value={category}>{category === 'all' ? 'All categories' : category}</option>)}</select></label>
        </div>
        <div className="apg-gift-grid">
          {filteredGifts.map(gift => <button type="button" key={gift.id} className={selectedGift?.id === gift.id ? 'apg-gift selected' : 'apg-gift'} onClick={() => setSelectedGift(gift)}>
            <span className="apg-gift-art"><img src={giftArtworkAsset(gift.id, gift.coin_cost)} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = giftArtworkFallback(gift.id, gift.coin_cost) }} /></span>
            <strong>{gift.name}</strong><small>{coins(gift.coin_cost)} coins</small>
          </button>)}
          {!filteredGifts.length && <div className="apg-empty">No gifts match your search.</div>}
        </div>
        <div className="apg-send-panel">
          <div className="apg-send-fields">
            <label>Quantity<select value={quantity} onChange={event => setQuantity(Number(event.target.value))}>{[1,2,5,10,20,50,100].map(value => <option key={value} value={value}>{value} ×</option>)}</select></label>
            <label>Optional admin note<input maxLength={240} value={note} onChange={event => setNote(event.target.value)} placeholder="Reason or campaign note" /></label>
          </div>
          <div className="apg-send-summary"><span>Selected recipient</span><strong>{selectedRecipient ? `@${selectedRecipient.username || selectedRecipient.display_name}` : 'Choose a member'}</strong><span>Gift total</span><strong>{selectedGift ? `${coins(total)} coins` : 'Choose a gift'}</strong></div>
          <button type="button" className="apg-send-button" onClick={() => void sendGift()} disabled={!canSend || busy || loading}>{busy ? 'Processing securely…' : 'Send official gift'}</button>
          {selectedGift && wallet && total > wallet.promotional_coins && <p className="apg-insufficient">The selected gift quantity exceeds the available wallet balance.</p>}
          <small className="apg-footnote">Each gift is debited from the administrator's promotional balance, recorded in the wallet ledger and audit log, and delivered as an in-app notification. Official gifts do not create creator cash-payout earnings.</small>
        </div>
      </section>
    </div>
  </section>
}
