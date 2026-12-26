import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './live-reward-drops.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type DropType = 'goody_bag' | 'treasure_box'
type Drop = {
  id: string
  room_id: string
  creator_id: string
  drop_type: DropType
  title: string
  reward_per_winner: number
  winner_count: number
  winners_selected: number
  ends_at: string
  status: 'active' | 'completed' | 'cancelled'
  created_at: string
  participant_count?: number
  claimed_count?: number
}
type Props = {
  roomId: string
  userId: string | null
  isHost: boolean
  walletBalance: number
  onBalanceUpdated: (balance: number) => void
  onOpenWallet: () => void
  onNotify: (message: string) => void
}
const validRoomId = (id: string) => /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id)

export default function LiveRewardDrops({ roomId, userId, isHost, walletBalance, onBalanceUpdated, onOpenWallet, onNotify }: Props) {
  const [open, setOpen] = useState(false)
  const [drops, setDrops] = useState<Drop[]>([])
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [createType, setCreateType] = useState<DropType>('goody_bag')
  const [title, setTitle] = useState('')
  const [reward, setReward] = useState('100')
  const [winnerCount, setWinnerCount] = useState('5')
  const [duration, setDuration] = useState('60')
  const [seconds, setSeconds] = useState(Date.now())
  const totalCost = Math.max(0, Number(reward) || 0) * Math.max(0, Number(winnerCount) || 0)
  const activeDrops = useMemo(() => drops.filter((drop) => drop.status === 'active'), [drops])

  async function refresh() {
    if (!supabase || !validRoomId(roomId)) return
    setLoading(true)
    const { data, error } = await (supabase as any).rpc('get_tikora_live_reward_drops', { p_room_id: roomId })
    if (error) onNotify('LIVE reward drops could not load: ' + error.message)
    else setDrops(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => { void refresh() }, [roomId, userId])
  useEffect(() => {
    if (!supabase || !validRoomId(roomId)) return
    const channel = supabase.channel('tikora-live-reward-drops-' + roomId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_reward_drops', filter: 'room_id=eq.' + roomId }, () => { void refresh() })
      .subscribe()
    const timer = window.setInterval(() => setSeconds(Date.now()), 1000)
    return () => { window.clearInterval(timer); void supabase?.removeChannel(channel) }
  }, [roomId, userId])

  function remaining(drop: Drop) {
    return Math.max(0, Math.ceil((new Date(drop.ends_at).getTime() - seconds) / 1000))
  }

  async function createDrop(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !userId) { onNotify('Sign in to launch a LIVE reward.'); return }
    if (!validRoomId(roomId)) { onNotify('Open a connected LIVE room first.'); return }
    const amount = Number(reward), winners = Number(winnerCount), secondsToRun = Number(duration)
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000 || !Number.isInteger(winners) || winners < 1 || winners > 100 || ![30,60,120,180,300].includes(secondsToRun)) {
      onNotify('Check the reward amount, winner count and duration.'); return
    }
    if (totalCost > walletBalance) { onOpenWallet(); onNotify('Your wallet does not have enough coins to fund this reward.'); return }
    setLoading(true)
    const { data, error } = await (supabase as any).rpc('create_tikora_live_reward_drop', {
      p_room_id: roomId, p_drop_type: createType, p_title: title.trim() || (createType === 'goody_bag' ? 'LIVE Goody Bag' : 'LIVE Treasure Box'),
      p_reward_per_winner: amount, p_winner_count: winners, p_duration_seconds: secondsToRun,
    })
    setLoading(false)
    if (error) { onNotify('Reward could not be launched: ' + error.message); return }
    if (data?.coins_remaining !== undefined) onBalanceUpdated(Number(data.coins_remaining))
    setOpen(false); setTitle(''); await refresh()
    onNotify(createType === 'goody_bag' ? 'Goody Bag launched. Viewers can enter before the draw closes.' : 'Treasure Box launched. Viewers can claim available rewards first-come, first-served.')
  }

  async function act(drop: Drop, action: 'enter' | 'claim' | 'draw' | 'expire') {
    if (!supabase || !userId) { onNotify('Sign in to participate in LIVE rewards.'); return }
    setBusyId(drop.id)
    const fn = action === 'enter' ? 'enter_tikora_live_goody_bag' : action === 'claim' ? 'claim_tikora_live_treasure_box' : action === 'expire' ? 'expire_tikora_live_treasure_box' : 'draw_tikora_live_goody_bag_winners'
    const { data, error } = await (supabase as any).rpc(fn, { p_drop_id: drop.id })
    setBusyId('')
    if (error) { onNotify('LIVE reward action failed: ' + error.message); return }
    if (action === 'draw') onNotify('Goody Bag draw completed. ' + Number(data?.winner_count ?? 0) + ' winner(s) received their rewards.')
    else if (action === 'claim') onNotify('Treasure Box reward claimed: ' + Number(data?.coins_awarded ?? 0).toLocaleString() + ' coins.')
    else onNotify('You entered the Goody Bag draw.')
    if (data?.coins_remaining !== undefined) onBalanceUpdated(Number(data.coins_remaining))
    await refresh()
  }

  return <div className="live-reward-launch">
    <button type="button" className="room-control" onClick={() => { setOpen(true); void refresh() }} aria-label="Open LIVE Goody Bag and Treasure Box"><span>🎁</span><small>Rewards</small></button>
    {open && <div className="live-reward-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
      <section className="live-reward-panel" role="dialog" aria-modal="true" aria-labelledby="live-reward-title">
        <header className="live-reward-header"><div><span className="eyebrow">TIKORA LIVE REWARDS</span><h2 id="live-reward-title">Goody Bag & Treasure Box</h2><p>Share coin rewards with your LIVE community.</p></div><button type="button" className="modal-close" onClick={() => setOpen(false)} aria-label="Close">×</button></header>
        {isHost && <div className="live-reward-create">
          <div className="live-reward-tabs"><button type="button" className={createType === 'goody_bag' ? 'active' : ''} onClick={() => setCreateType('goody_bag')}>🎁 Goody Bag</button><button type="button" className={createType === 'treasure_box' ? 'active' : ''} onClick={() => setCreateType('treasure_box')}>💎 Treasure Box</button></div>
          <form onSubmit={createDrop}>
            <label>Reward title<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={createType === 'goody_bag' ? 'LIVE Goody Bag' : 'LIVE Treasure Box'} /></label>
            <div className="live-reward-fields"><label>Coins per winner<input type="number" min="1" max="1000000" value={reward} onChange={(e) => setReward(e.target.value)} required /></label><label>Number of winners<input type="number" min="1" max="100" value={winnerCount} onChange={(e) => setWinnerCount(e.target.value)} required /></label></div>
            <label>Entry window<select value={duration} onChange={(e) => setDuration(e.target.value)}><option value="30">30 seconds</option><option value="60">1 minute</option><option value="120">2 minutes</option><option value="180">3 minutes</option><option value="300">5 minutes</option></select></label>
            <div className="live-reward-cost"><span><TikoraIcon3D name="coin" size={15} /> Total funding · {totalCost.toLocaleString()} coins</span><span><TikoraIcon3D name="coin" size={15} /> Wallet · {walletBalance.toLocaleString()}</span></div>
            <button className="button button-primary full-button" type="submit" disabled={loading || totalCost < 1 || totalCost > walletBalance}>{loading ? 'Launching…' : 'Launch ' + (createType === 'goody_bag' ? 'Goody Bag' : 'Treasure Box')}</button>
          </form>
          <p className="live-reward-note">{createType === 'goody_bag' ? 'Participants enter once. Winners are selected randomly after the timer ends.' : 'The first eligible viewers to claim receive the reward. Unclaimed coins are returned to the host after expiry.'}</p>
        </div>}
        <div className="live-reward-list-heading"><strong>LIVE rewards</strong><button type="button" onClick={() => void refresh()} disabled={loading}>Refresh</button></div>
        {loading && <p className="live-reward-empty">Loading rewards…</p>}
        {!loading && activeDrops.length === 0 && <p className="live-reward-empty">No active reward drops right now.</p>}
        {activeDrops.map((drop) => <article className="live-reward-card" key={drop.id}>
          <div className="live-reward-card-top"><span>{drop.drop_type === 'goody_bag' ? '🎁 GOODY BAG' : '💎 TREASURE BOX'}</span><b>{remaining(drop) > 0 ? remaining(drop) + 's left' : 'Closing'}</b></div>
          <h3>{drop.title}</h3><div className="live-reward-stats"><span><TikoraIcon3D name="coin" size={15} /> {drop.reward_per_winner.toLocaleString()} coins / winner</span><span>{drop.winner_count} winners</span></div>
          <div className="live-reward-stats"><span>{Number(drop.participant_count ?? 0)} entered</span><span>{Number(drop.claimed_count ?? 0)} claimed</span></div>
          {drop.drop_type === 'goody_bag'
            ? isHost
              ? <button type="button" className="button button-primary full-button" disabled={busyId === drop.id || remaining(drop) > 0} onClick={() => void act(drop, 'draw')}>{remaining(drop) > 0 ? 'Draw available when timer ends' : 'Draw winners'}</button>
              : <button type="button" className="button button-primary full-button" disabled={busyId === drop.id || remaining(drop) <= 0} onClick={() => void act(drop, 'enter')}>{busyId === drop.id ? 'Entering…' : 'Enter Goody Bag'}</button>
            : isHost && remaining(drop) <= 0
              ? <button type="button" className="button button-primary full-button" disabled={busyId === drop.id} onClick={() => void act(drop, 'expire')}>{busyId === drop.id ? 'Closing…' : 'Close & refund unclaimed coins'}</button>
              : <button type="button" className="button button-primary full-button" disabled={busyId === drop.id || remaining(drop) <= 0 || Number(drop.claimed_count ?? 0) >= drop.winner_count} onClick={() => void act(drop, 'claim')}>{busyId === drop.id ? 'Claiming…' : Number(drop.claimed_count ?? 0) >= drop.winner_count ? 'All rewards claimed' : 'Open Treasure Box'}</button>}
        </article>)}
        <footer className="live-reward-footer"><span>Rewards are funded and settled by Tikora's server-side coin ledger.</span><button type="button" onClick={onOpenWallet}><TikoraIcon3D name="coin" size={17} /> Wallet</button></footer>
      </section>
    </div>}
  </div>
}
