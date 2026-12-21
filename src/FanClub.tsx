import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'

type FanClubScreenProps = {
  session: Session | null
  creatorDisplayName: string
  onAuthRequired: () => void
  onNotify: (message: string) => void
}

type FanClub = {
  id: string
  creator_id: string
  name: string
  description: string
  creator_name: string
  username: string | null
  avatar_url: string | null
  member_count: number
  is_member: boolean
  enabled: boolean
}

type FanClubMember = {
  user_id: string
  fan_level: number
  joined_at: string
  display_name: string
  username: string
}

type FanClubPerk = {
  id: string
  min_level: number
  name: string
  description: string
}

type FanClubPost = {
  id: string
  author_id: string
  body: string
  created_at: string
}

type FanClubMessage = {
  id: string
  author_id: string
  body: string
  created_at: string
}

type HeartMe = {
  fan_club_id: string
  name: string
  symbol: string
  description: string
}

type HeartContribution = {
  user_id: string
  heart_symbol: string
  note: string
  created_at: string
  display_name?: string
}

type FanClubTopSupporter = {
  user_id: string
  display_name: string
  username: string
  total_coins: number
  total_gifts: number
}

type FanClubSettings = {
  fan_club_id: string
  community_link: string
  show_badges: boolean
  highlight_top_supporters: boolean
}

const heartChoices = ['💗', '💖', '💜', '💙', '💛', '❤️', '🧡', '💚', '🩷', '🤍', '🩵', '🖤']
const tabs = ['Overview', 'Posts', 'Chat', 'Members', 'Heart Me'] as const
type FanClubTab = (typeof tabs)[number]

function timeLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Recently'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function FanClub({ session, creatorDisplayName, onAuthRequired, onNotify }: FanClubScreenProps) {
  const [clubs, setClubs] = useState<FanClub[]>([])
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<FanClubTab>('Overview')
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [members, setMembers] = useState<FanClubMember[]>([])
  const [perks, setPerks] = useState<FanClubPerk[]>([])
  const [posts, setPosts] = useState<FanClubPost[]>([])
  const [messages, setMessages] = useState<FanClubMessage[]>([])
  const [heartMe, setHeartMe] = useState<HeartMe | null>(null)
  const [heartContributions, setHeartContributions] = useState<HeartContribution[]>([])
  const [topSupporters, setTopSupporters] = useState<FanClubTopSupporter[]>([])
  const [clubSettings, setClubSettings] = useState<FanClubSettings | null>(null)
  const [clubNameDraft, setClubNameDraft] = useState('')
  const [clubDescriptionDraft, setClubDescriptionDraft] = useState('')
  const [communityLinkDraft, setCommunityLinkDraft] = useState('')
  const [postDraft, setPostDraft] = useState('')
  const [messageDraft, setMessageDraft] = useState('')
  const [heartNameDraft, setHeartNameDraft] = useState('Heart Me')
  const [heartDescriptionDraft, setHeartDescriptionDraft] = useState('A shared symbol created by the people who make this community.')
  const [heartSymbolDraft, setHeartSymbolDraft] = useState('💗')
  const [heartNoteDraft, setHeartNoteDraft] = useState('')
  const [perkNameDraft, setPerkNameDraft] = useState('')
  const [perkDescriptionDraft, setPerkDescriptionDraft] = useState('')
  const [perkLevelDraft, setPerkLevelDraft] = useState('1')
  const [busy, setBusy] = useState(false)

  const selectedClub = clubs.find((club) => club.id === selectedClubId) ?? null
  const isOwner = Boolean(selectedClub && session?.user.id === selectedClub.creator_id)
  const isMember = Boolean(selectedClub && selectedClub.is_member)
  const canAccess = isOwner || isMember
  const myFanLevel = members.find((member) => member.user_id === session?.user.id)?.fan_level ?? 0
  const displayName = session?.user.user_metadata?.display_name || creatorDisplayName || 'Tikora creator'

  const filteredClubs = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return clubs
    return clubs.filter((club) => [club.name, club.description, club.creator_name, club.username ?? ''].join(' ').toLowerCase().includes(query))
  }, [clubs, search])

  async function refreshDirectory(preferredId?: string | null) {
    const client = supabase
    if (!client) {
      setError('Fan Clubs need a configured Supabase connection. The preview will not create pretend memberships.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    const { data, error: directoryError } = await client.rpc('get_tikora_fan_club_directory')
    if (directoryError) {
      setError('Fan Club directory is unavailable. Apply migration 018_fan_club_community.sql, then reload.')
      setLoading(false)
      return
    }
    const rows = (data ?? []) as FanClub[]
    setClubs(rows)
    setSelectedClubId((current) => {
      const desired = preferredId ?? current
      if (desired && rows.some((club) => club.id === desired)) return desired
      const ownClub = rows.find((club) => club.creator_id === session?.user.id)
      return ownClub?.id ?? rows[0]?.id ?? null
    })
    setLoading(false)
  }

  async function refreshClubDetails(club: FanClub) {
    const client = supabase
    if (!client || !session || !(club.creator_id === session.user.id || club.is_member)) {
      setMembers([])
      setPosts([])
      setMessages([])
      setHeartMe(null)
      setHeartContributions([])
      setTopSupporters([])
      setClubSettings(null)
      const { data: publicPerks } = client
        ? await client.from('fan_club_perks').select('id, min_level, name, description').eq('fan_club_id', club.id).eq('enabled', true).order('min_level')
        : { data: [] }
      setPerks((publicPerks ?? []) as FanClubPerk[])
      return
    }

    setDetailLoading(true)
    const [memberResult, perkResult, postResult, messageResult, heartResult, contributionResult, settingsResult] = await Promise.all([
      client.from('fan_club_memberships').select('user_id, fan_level, joined_at').eq('fan_club_id', club.id).order('joined_at', { ascending: true }),
      client.from('fan_club_perks').select('id, min_level, name, description').eq('fan_club_id', club.id).eq('enabled', true).order('min_level'),
      client.from('fan_club_posts').select('id, author_id, body, created_at').eq('fan_club_id', club.id).order('created_at', { ascending: false }).limit(50),
      client.from('fan_club_messages').select('id, author_id, body, created_at').eq('fan_club_id', club.id).order('created_at', { ascending: true }).limit(100),
      client.from('fan_club_heart_me').select('fan_club_id, name, symbol, description').eq('fan_club_id', club.id).maybeSingle(),
      client.from('fan_club_heart_me_votes').select('user_id, heart_symbol, note, created_at').eq('fan_club_id', club.id).order('created_at', { ascending: true }),
      client.from('fan_club_private_settings').select('fan_club_id, community_link, show_badges, highlight_top_supporters').eq('fan_club_id', club.id).maybeSingle(),
    ])
    const topSupporterResult = settingsResult.data?.highlight_top_supporters !== false
      ? await client.rpc('get_tikora_fan_club_top_supporters', { p_fan_club_id: club.id, p_limit: 5 })
      : { data: [] }

    const userIds = [...new Set([
      ...((memberResult.data ?? []).map((item: { user_id: string }) => item.user_id)),
      ...((messageResult.data ?? []).map((item: { author_id: string }) => item.author_id)),
      ...((contributionResult.data ?? []).map((item: { user_id: string }) => item.user_id)),
    ])]
    const profilesResult = userIds.length
      ? await client.from('profiles').select('id, display_name, username').in('id', userIds)
      : { data: [] }
    const profileMap = new Map<string, { display_name: string; username: string }>(
      (profilesResult.data ?? []).map((profile: { id: string; display_name: string; username: string }) => [profile.id, profile] as const),
    )

    setMembers((memberResult.data ?? []).map((member: { user_id: string; fan_level: number; joined_at: string }) => {
      const profile = profileMap.get(member.user_id)
      return {
        ...member,
        display_name: profile?.display_name ?? 'Tikora member',
        username: profile?.username ?? member.user_id.slice(0, 8),
      }
    }))
    setPerks((perkResult.data ?? []) as FanClubPerk[])
    setPosts((postResult.data ?? []) as FanClubPost[])
    setMessages((messageResult.data ?? []) as FanClubMessage[])
    setHeartMe((heartResult.data ?? null) as HeartMe | null)
    setHeartContributions((contributionResult.data ?? []).map((item: Omit<HeartContribution, 'display_name'>) => ({
      ...item,
      display_name: profileMap.get(item.user_id)?.display_name ?? 'Fan Club member',
    })))
    setClubSettings((settingsResult.data ?? null) as FanClubSettings | null)
    setTopSupporters((topSupporterResult.data ?? []) as FanClubTopSupporter[])
    setClubNameDraft(club.name)
    setClubDescriptionDraft(club.description)
    setCommunityLinkDraft(settingsResult.data?.community_link ?? '')
    if (heartResult.data) {
      setHeartNameDraft(heartResult.data.name)
      setHeartDescriptionDraft(heartResult.data.description)
      setHeartSymbolDraft(heartResult.data.symbol)
    }
    setDetailLoading(false)
  }

  useEffect(() => {
    void refreshDirectory()
  }, [session?.user.id])

  useEffect(() => {
    if (!selectedClub) {
      setMembers([])
      setPerks([])
      setPosts([])
      setMessages([])
      setHeartMe(null)
      setHeartContributions([])
      setTopSupporters([])
      setClubSettings(null)
      return
    }
    void refreshClubDetails(selectedClub)
  }, [selectedClub?.id, selectedClub?.is_member, session?.user.id])

  useEffect(() => {
    const client = supabase
    if (!client || !session || !selectedClub || !canAccess || activeTab !== 'Chat') return
    const channel = client.channel('tikora-fan-club-chat-' + selectedClub.id)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'fan_club_messages',
        filter: 'fan_club_id=eq.' + selectedClub.id,
      }, (payload) => {
        const message = payload.new as FanClubMessage
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message])
      })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [selectedClub?.id, session?.user.id, canAccess, activeTab])

  async function createClub() {
    if (!session) {
      onAuthRequired()
      return
    }
    const client = supabase
    if (!client) {
      onNotify('Connect Supabase before creating a Fan Club.')
      return
    }
    setBusy(true)
    const { data, error: createError } = await client.from('fan_clubs').upsert({
      creator_id: session.user.id,
      name: displayName + ' Fan Club',
      description: 'A community for people who support and connect with ' + displayName + '.',
      enabled: true,
    }, { onConflict: 'creator_id' }).select('id').single()
    setBusy(false)
    if (createError) {
      onNotify('Fan Club could not be created: ' + createError.message)
      return
    }
    await refreshDirectory(data.id)
    onNotify('Your Fan Club is ready to manage.')
  }

  async function joinClub(club: FanClub) {
    if (!session) {
      onAuthRequired()
      return
    }
    if (club.creator_id === session.user.id) {
      setSelectedClubId(club.id)
      return
    }
    const client = supabase
    if (!client) return
    setBusy(true)
    const { data: joinStatus, error: joinError } = await (client as any).rpc('request_tikora_fan_club_membership', {
      p_fan_club_id: club.id,
    })
    setBusy(false)
    if (joinError) {
      onNotify('You could not join this Fan Club: ' + joinError.message)
      return
    }
    await refreshDirectory(club.id)
    setActiveTab('Overview')
    onNotify(joinStatus === 'requested'
      ? 'Your request to join ' + club.name + ' was sent to the creator.'
      : 'You joined ' + club.name + '. Welcome to the community!')
  }

  async function leaveClub(club: FanClub) {
    if (!session || !supabase) return
    setBusy(true)
    const { error: leaveError } = await supabase.from('fan_club_memberships')
      .delete().eq('fan_club_id', club.id).eq('user_id', session.user.id)
    setBusy(false)
    if (leaveError) {
      onNotify('Membership could not be updated: ' + leaveError.message)
      return
    }
    await refreshDirectory(club.id)
    setActiveTab('Overview')
    onNotify('You left ' + club.name + '.')
  }

  async function saveClubSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedClub || !isOwner || !supabase) return
    const client = supabase
    setBusy(true)
    const [{ error: clubError }, { error: settingsError }] = await Promise.all([
      client.from('fan_clubs').update({
        name: clubNameDraft.trim(),
        description: clubDescriptionDraft.trim(),
        updated_at: new Date().toISOString(),
      }).eq('id', selectedClub.id).eq('creator_id', session.user.id),
      client.from('fan_club_private_settings').upsert({
        fan_club_id: selectedClub.id,
        community_link: communityLinkDraft.trim(),
        show_badges: clubSettings?.show_badges ?? true,
        highlight_top_supporters: clubSettings?.highlight_top_supporters ?? true,
      }, { onConflict: 'fan_club_id' }),
    ])
    setBusy(false)
    if (clubError || settingsError) {
      onNotify('Fan Club settings could not be saved: ' + (clubError?.message ?? settingsError?.message))
      return
    }
    await refreshDirectory(selectedClub.id)
    onNotify('Fan Club settings saved.')
  }

  async function toggleClubOption(option: 'show_badges' | 'highlight_top_supporters') {
    if (!session || !selectedClub || !isOwner || !supabase) return
    const current = clubSettings?.[option] ?? true
    const next = !current
    const values = {
      fan_club_id: selectedClub.id,
      community_link: communityLinkDraft,
      show_badges: option === 'show_badges' ? next : clubSettings?.show_badges ?? true,
      highlight_top_supporters: option === 'highlight_top_supporters' ? next : clubSettings?.highlight_top_supporters ?? true,
    }
    const { error: settingsError } = await supabase.from('fan_club_private_settings').upsert(values, { onConflict: 'fan_club_id' })
    if (settingsError) {
      onNotify('Fan Club preference could not be saved: ' + settingsError.message)
      return
    }
    setClubSettings({ ...values })
    if (option === 'highlight_top_supporters') await refreshClubDetails(selectedClub)
  }

  async function toggleClubAvailability() {
    if (!session || !selectedClub || !isOwner || !supabase) return
    const { error: updateError } = await supabase.from('fan_clubs').update({
      enabled: !selectedClub.enabled,
      updated_at: new Date().toISOString(),
    }).eq('id', selectedClub.id).eq('creator_id', session.user.id)
    if (updateError) {
      onNotify('Fan Club availability could not be changed: ' + updateError.message)
      return
    }
    await refreshDirectory(selectedClub.id)
    onNotify(selectedClub.enabled ? 'Fan Club paused. Existing memberships are preserved.' : 'Fan Club is open for new members.')
  }

  async function publishPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedClub || !isOwner || !supabase || !postDraft.trim()) return
    setBusy(true)
    const { error: postError } = await supabase.from('fan_club_posts').insert({
      fan_club_id: selectedClub.id,
      author_id: session.user.id,
      body: postDraft.trim(),
    })
    setBusy(false)
    if (postError) {
      onNotify('Fan Club post could not be published: ' + postError.message)
      return
    }
    setPostDraft('')
    await refreshClubDetails(selectedClub)
    onNotify('Exclusive Fan Club update published.')
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedClub || !canAccess || !supabase || !messageDraft.trim()) return
    setBusy(true)
    const { error: messageError } = await supabase.from('fan_club_messages').insert({
      fan_club_id: selectedClub.id,
      author_id: session.user.id,
      body: messageDraft.trim(),
    })
    setBusy(false)
    if (messageError) {
      onNotify('Fan Club message could not be sent: ' + messageError.message)
      return
    }
    setMessageDraft('')
    await refreshClubDetails(selectedClub)
  }

  async function saveHeartMe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedClub || !isOwner || !supabase) return
    setBusy(true)
    const { error: heartError } = await supabase.from('fan_club_heart_me').upsert({
      fan_club_id: selectedClub.id,
      name: heartNameDraft.trim() || 'Heart Me',
      symbol: heartSymbolDraft,
      description: heartDescriptionDraft.trim(),
      created_by: session.user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'fan_club_id' })
    setBusy(false)
    if (heartError) {
      onNotify('Heart Me could not be saved: ' + heartError.message)
      return
    }
    await refreshClubDetails(selectedClub)
    onNotify('Your community Heart Me is saved.')
  }

  async function contributeHeart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedClub || !canAccess || !heartMe || !supabase) return
    setBusy(true)
    const { error: voteError } = await supabase.from('fan_club_heart_me_votes').upsert({
      fan_club_id: selectedClub.id,
      user_id: session.user.id,
      heart_symbol: heartSymbolDraft,
      note: heartNoteDraft.trim(),
    }, { onConflict: 'fan_club_id,user_id' })
    setBusy(false)
    if (voteError) {
      onNotify('Your Heart Me contribution could not be saved: ' + voteError.message)
      return
    }
    setHeartNoteDraft('')
    await refreshClubDetails(selectedClub)
    onNotify('Your heart has been added to the community Heart Me.')
  }

  async function addPerk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedClub || !isOwner || !supabase || !perkNameDraft.trim()) return
    const level = Math.max(1, Math.min(50, Number(perkLevelDraft) || 1))
    setBusy(true)
    const { error: perkError } = await supabase.from('fan_club_perks').insert({
      fan_club_id: selectedClub.id,
      min_level: level,
      name: perkNameDraft.trim(),
      description: perkDescriptionDraft.trim(),
      enabled: true,
    })
    setBusy(false)
    if (perkError) {
      onNotify('Fan Club perk could not be added: ' + perkError.message)
      return
    }
    setPerkNameDraft('')
    setPerkDescriptionDraft('')
    setPerkLevelDraft('1')
    await refreshClubDetails(selectedClub)
  }

  async function removePerk(perkId: string) {
    if (!supabase || !selectedClub || !isOwner) return
    const { error: removeError } = await supabase.from('fan_club_perks').delete().eq('id', perkId).eq('fan_club_id', selectedClub.id)
    if (removeError) {
      onNotify('Fan Club perk could not be removed: ' + removeError.message)
      return
    }
    await refreshClubDetails(selectedClub)
  }

  async function updateMemberLevel(userId: string, fanLevel: number) {
    if (!supabase || !selectedClub || !isOwner) return
    const nextLevel = Math.max(1, Math.min(50, Math.round(fanLevel)))
    const { error: updateError } = await supabase.from('fan_club_memberships')
      .update({ fan_level: nextLevel })
      .eq('fan_club_id', selectedClub.id)
      .eq('user_id', userId)
    if (updateError) {
      onNotify('Fan Club level could not be updated: ' + updateError.message)
      return
    }
    setMembers((current) => current.map((member) => member.user_id === userId ? { ...member, fan_level: nextLevel } : member))
    onNotify('Fan Club level updated. This is separate from Gifter Level.')
  }

  async function removeMember(userId: string) {
    if (!supabase || !selectedClub || !isOwner || userId === selectedClub.creator_id) return
    const { error: removeError } = await supabase.from('fan_club_memberships').delete().eq('fan_club_id', selectedClub.id).eq('user_id', userId)
    if (removeError) {
      onNotify('Member could not be removed: ' + removeError.message)
      return
    }
    await refreshDirectory(selectedClub.id)
    onNotify('Member removed from the Fan Club.')
  }

  const heartTotals = heartContributions.reduce<Record<string, number>>((totals, item) => {
    totals[item.heart_symbol] = (totals[item.heart_symbol] ?? 0) + 1
    return totals
  }, {})
  const myContribution = heartContributions.find((item) => item.user_id === session?.user.id)

  return (
    <div className="page-stack fanclub-page">
      <header className="fanclub-page-heading">
        <div>
          <div className="eyebrow">YOUR PEOPLE · YOUR COMMUNITY</div>
          <h1>Fan Clubs</h1>
          <p>Join a creator’s community, share members-only updates and build its Heart Me together.</p>
        </div>
        <button className="button button-primary" onClick={() => {
          const ownClub = clubs.find((club) => club.creator_id === session?.user.id)
          if (ownClub) {
            setSelectedClubId(ownClub.id)
            setActiveTab('Overview')
          } else {
            void createClub()
          }
        }} disabled={busy || !session}>
          {clubs.some((club) => club.creator_id === session?.user.id) ? 'Open your Fan Club' : 'Create your Fan Club'}
        </button>
      </header>

      {error && <div className="fanclub-notice" role="status">{error}</div>}

      <section className="fanclub-spotlight">
        <div className="fanclub-spotlight-mark"><TikoraIcon3D name="fan-club" size={31} /></div>
        <div>
          <span>HEART ME · MADE TOGETHER</span>
          <h2>A shared symbol for your fan community.</h2>
          <p>Members can add their own heart and message to the club’s unique Heart Me.</p>
        </div>
      </section>

      <div className="fanclub-workspace">
        <aside className="fanclub-directory panel-card">
          <div className="section-heading-row compact">
            <div><div className="eyebrow">FIND YOUR PEOPLE</div><h2>Discover Fan Clubs</h2></div>
            <span className="period-chip">{clubs.length}</span>
          </div>
          <label className="fanclub-search">
            <TikoraIcon3D name="search" size={19} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search clubs or creators" />
          </label>
          {loading ? <div className="studio-empty">Loading Fan Clubs…</div> : filteredClubs.length ? (
            <div className="fanclub-directory-list">
              {filteredClubs.map((club) => {
                const own = club.creator_id === session?.user.id
                return (
                  <article className={selectedClubId === club.id ? 'fanclub-directory-item active' : 'fanclub-directory-item'} key={club.id}>
                    <button className="fanclub-directory-select" onClick={() => { setSelectedClubId(club.id); setActiveTab('Overview') }}>
                      <span className="fanclub-avatar">{club.creator_name.slice(0, 1).toUpperCase()}</span>
                      <span className="fanclub-directory-copy"><strong>{club.name}</strong><small>{club.creator_name} · {club.member_count.toLocaleString()} members</small></span>
                    </button>
                    {own
                      ? <span className="fanclub-owner-chip">YOUR CLUB</span>
                      : club.is_member
                        ? <button className="fanclub-member-chip" onClick={() => setSelectedClubId(club.id)}>Joined</button>
                        : <button className="fanclub-join-small" disabled={busy || !club.enabled} onClick={() => void joinClub(club)}>Join</button>}
                  </article>
                )
              })}
            </div>
          ) : <div className="studio-empty">{search ? 'No Fan Clubs match your search.' : 'No Fan Clubs have been published yet. Create yours to start a community.'}</div>}
        </aside>

        <section className="fanclub-detail">
          {!selectedClub ? (
            <div className="panel-card fanclub-empty-state">
              <TikoraIcon3D name="fan-club" size={26} /><h2>Start a Fan Club</h2>
              <p>Create a home for your supporters, publish exclusive updates and invite your community to create a Heart Me together.</p>
              <button className="button button-primary" onClick={() => void createClub()} disabled={busy || !session}>Create Fan Club</button>
              {!session && <button className="button button-outline" onClick={onAuthRequired}>Sign in to create or join</button>}
            </div>
          ) : (
            <>
              <section className="panel-card fanclub-detail-hero">
                <div className="fanclub-detail-topline"><span className="eyebrow">{isOwner ? 'CREATOR COMMUNITY' : 'FAN COMMUNITY'}</span><span className={selectedClub.enabled ? 'status-pill active' : 'status-pill'}>{selectedClub.enabled ? 'Open to join' : 'Paused'}</span></div>
                <div className="fanclub-detail-title">
                  <span className="fanclub-avatar fanclub-avatar-large">{selectedClub.creator_name.slice(0, 1).toUpperCase()}</span>
                  <div><h2>{selectedClub.name}</h2><p>By {selectedClub.creator_name}{selectedClub.username ? ' · @' + selectedClub.username : ''}</p></div>
                </div>
                <p className="fanclub-description">{selectedClub.description || 'A place for supporters to connect and celebrate this creator.'}</p>
                <div className="fanclub-stat-row">
                  <div><strong>{selectedClub.member_count.toLocaleString()}</strong><span>Members</span></div>
                  <div><strong>{posts.length.toLocaleString()}</strong><span>Exclusive updates</span></div>
                  <div><strong>{heartContributions.length.toLocaleString()}</strong><span>Heart Me contributions</span></div>
                </div>
                <div className="fanclub-primary-actions">
                  {isOwner
                    ? <button className="button button-outline" onClick={() => setActiveTab('Members')}>Manage members</button>
                    : isMember
                      ? <button className="button button-outline" disabled={busy} onClick={() => void leaveClub(selectedClub)}>Leave Fan Club</button>
                      : <button className="button button-primary" disabled={busy || !session || !selectedClub.enabled} onClick={() => void joinClub(selectedClub)}>{session ? 'Join Fan Club' : 'Sign in to join'}</button>}
                  {!session && <button className="button button-outline" onClick={onAuthRequired}>Sign in</button>}
                </div>
                {!canAccess && <div className="fanclub-locked-note">Join this Fan Club to unlock exclusive posts, member chat, the member directory and the shared Heart Me.</div>}
                {isMember && <div className="fanclub-member-status">✓ You’re a member of this Fan Club. Your membership level is shown in the Members area.</div>}
              </section>

              {canAccess && (
                <>
                  <nav className="fanclub-tabs" aria-label="Fan Club sections">
                    {tabs.map((tab) => <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)}>{tab}</button>)}
                  </nav>

                  {detailLoading && <div className="studio-empty">Loading your community…</div>}

                  {activeTab === 'Overview' && !detailLoading && (
                    <div className="fanclub-overview-grid">
                      <section className="panel-card">
                        <div className="eyebrow">COMMUNITY PERKS</div><h2>Member benefits</h2>
                        <p className="studio-muted">Creators can set the milestones and benefits available to their supporters.</p>
                        {perks.length ? <div className="fanclub-perk-list">{perks.map((perk) => {
                          const unlocked = isOwner || myFanLevel >= perk.min_level
                          return <div className="fanclub-perk-row" key={perk.id}><span>LV {perk.min_level}</span><div><strong>{perk.name}</strong><small>{perk.description}</small></div><span className={unlocked ? 'fanclub-perk-state unlocked' : 'fanclub-perk-state'}>{unlocked ? 'Unlocked' : 'Locked'}</span>{isOwner && <button aria-label={'Remove ' + perk.name} onClick={() => void removePerk(perk.id)}>×</button>}</div>
                        })}</div> : <div className="studio-empty">No member perks have been added yet.</div>}
                        {!isOwner && <p className="studio-note">Your Fan Club perks are based on your assigned Fan Club level. This is not your LIVE Gifter Level.</p>}
                        {isOwner && <form className="fanclub-perk-form" onSubmit={addPerk}>
                          <div className="eyebrow">ADD A MEMBER PERK</div>
                          <input className="text-field" value={perkNameDraft} onChange={(event) => setPerkNameDraft(event.target.value)} placeholder="Perk name" maxLength={70} required />
                          <textarea className="text-area" value={perkDescriptionDraft} onChange={(event) => setPerkDescriptionDraft(event.target.value)} placeholder="Describe the benefit" maxLength={280} rows={2} />
                          <label className="field-label">Unlock at fan level
                            <select className="text-field" value={perkLevelDraft} onChange={(event) => setPerkLevelDraft(event.target.value)}>{[1,5,10,20,30,40,50].map((level) => <option key={level} value={level}>Level {level}</option>)}</select>
                          </label>
                          <button className="button button-primary" type="submit" disabled={busy || !perkNameDraft.trim()}>Add perk</button>
                        </form>}
                      </section>
                      <section className="panel-card">
                        <div className="eyebrow">HEART ME</div><h2>{heartMe?.symbol ?? '💗'} {heartMe?.name ?? 'Create your Heart Me'}</h2>
                        <p className="studio-muted">{heartMe?.description ?? 'The shared heart that represents this Fan Club is ready for its members to create together.'}</p>
                        <div className="fanclub-heart-preview">{heartMe?.symbol ?? '♡'}<span>{heartContributions.length} community contributions</span></div>
                        <button className="button button-outline full-button" onClick={() => setActiveTab('Heart Me')}>{heartMe ? 'Contribute to Heart Me' : 'Set up Heart Me'} <span>→</span></button>
                      </section>
                      {isOwner && <section className="panel-card fanclub-owner-settings">
                        <div className="eyebrow">CREATOR CONTROLS</div><h2>Fan Club settings</h2>
                        <form onSubmit={saveClubSettings}>
                          <label className="field-label">Fan Club name<input className="text-field" value={clubNameDraft} onChange={(event) => setClubNameDraft(event.target.value)} maxLength={60} required /></label>
                          <label className="field-label">Description<textarea className="text-area" value={clubDescriptionDraft} onChange={(event) => setClubDescriptionDraft(event.target.value)} maxLength={500} rows={3} /></label>
                          <label className="field-label">Private community link<input className="text-field" type="url" value={communityLinkDraft} onChange={(event) => setCommunityLinkDraft(event.target.value)} placeholder="https://…" /></label>
                          <button className="button button-primary" type="submit" disabled={busy}>Save settings</button>
                        </form>
                        <div className="fanclub-setting-row"><div><strong>Show member badges</strong><small>Display fan levels in the community.</small></div><button className={clubSettings?.show_badges !== false ? 'switch-control on' : 'switch-control'} aria-pressed={clubSettings?.show_badges !== false} onClick={() => void toggleClubOption('show_badges')}><i /></button></div>
                        <div className="fanclub-setting-row"><div><strong>Highlight top supporters</strong><small>Feature members based on LIVE gifts sent to you.</small></div><button className={clubSettings?.highlight_top_supporters !== false ? 'switch-control on' : 'switch-control'} aria-pressed={clubSettings?.highlight_top_supporters !== false} onClick={() => void toggleClubOption('highlight_top_supporters')}><i /></button></div>
                        <p className="studio-note">Fan Club levels are assigned here by the creator. They do not automatically follow Gifter Level, gift spending or paid membership.</p>
                        <button className="button button-outline full-button" onClick={() => void toggleClubAvailability()}>{selectedClub.enabled ? 'Pause new memberships' : 'Reopen Fan Club'}</button>
                      </section>}
                      {clubSettings?.highlight_top_supporters !== false && <section className="panel-card fanclub-top-supporters">
                        <div className="section-heading-row compact"><div><div className="eyebrow">COMMUNITY RECOGNITION</div><h2>Top supporters</h2></div><span className="period-chip">All-time LIVE gifts</span></div>
                        {topSupporters.length ? <div className="fanclub-member-list">{topSupporters.map((supporter, index) => <article className="fanclub-member-row" key={supporter.user_id}><span className="fanclub-top-rank">{index + 1}</span><div><strong>{supporter.display_name}</strong><small>@{supporter.username} · {supporter.total_gifts.toLocaleString()} gifts sent to this creator</small></div><span className="fanclub-level">{supporter.total_coins.toLocaleString()} coins</span></article>)}</div> : <div className="studio-empty">No Fan Club members have sent LIVE gifts to this creator yet.</div>}
                      </section>}
                      {clubSettings?.community_link && <section className="panel-card">
                        <div className="eyebrow">PRIVATE COMMUNITY</div><h2>Member space</h2><p className="studio-muted">This invite is available only to current Fan Club members.</p><a className="button button-outline" href={clubSettings.community_link} target="_blank" rel="noreferrer">Open private community ↗</a>
                      </section>}
                    </div>
                  )}

                  {activeTab === 'Posts' && !detailLoading && (
                    <section className="panel-card fanclub-content-panel">
                      <div className="section-heading-row compact"><div><div className="eyebrow">MEMBERS ONLY</div><h2>Exclusive updates</h2></div><span className="period-chip">{posts.length}</span></div>
                      {isOwner && <form className="fanclub-compose" onSubmit={publishPost}><textarea className="text-area" value={postDraft} onChange={(event) => setPostDraft(event.target.value)} placeholder="Share an update with your Fan Club…" rows={3} maxLength={3000} /><div><small>{postDraft.length}/3000</small><button className="button button-primary" type="submit" disabled={busy || !postDraft.trim()}>Publish to members</button></div></form>}
                      {posts.length ? <div className="fanclub-post-list">{posts.map((post) => <article className="fanclub-post" key={post.id}><div className="eyebrow">FAN CLUB UPDATE · {timeLabel(post.created_at)}</div><p>{post.body}</p></article>)}</div> : <div className="studio-empty">No exclusive updates yet. New creator posts for members will appear here.</div>}
                    </section>
                  )}

                  {activeTab === 'Chat' && !detailLoading && (
                    <section className="panel-card fanclub-content-panel">
                      <div className="section-heading-row compact"><div><div className="eyebrow">FAN CLUB COMMUNITY</div><h2>Member chat</h2></div><span className="period-chip">{messages.length}</span></div>
                      <div className="fanclub-chat-list">{messages.length ? messages.map((message) => {
                        const author = members.find((member) => member.user_id === message.author_id)
                        return <article className="fanclub-chat-message" key={message.id}><span className="fanclub-chat-avatar">{(author?.display_name ?? (message.author_id === session?.user.id ? displayName : 'F')).slice(0, 1).toUpperCase()}</span><div><strong>{message.author_id === session?.user.id ? 'You' : author?.display_name ?? 'Fan Club member'}</strong><small>{timeLabel(message.created_at)}</small><p>{message.body}</p></div></article>
                      }) : <div className="studio-empty">Start the conversation with your community.</div>}</div>
                      <form className="fanclub-chat-compose" onSubmit={sendMessage}><input value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} placeholder="Write to your Fan Club…" maxLength={2000} /><button className="button button-primary" type="submit" disabled={busy || !messageDraft.trim()}>Send</button></form>
                    </section>
                  )}

                  {activeTab === 'Members' && !detailLoading && (
                    <section className="panel-card fanclub-content-panel">
                      <div className="section-heading-row compact"><div><div className="eyebrow">THE COMMUNITY</div><h2>Fan Club members</h2></div><span className="period-chip">{members.length}</span></div>
                      <div className="fanclub-member-list">{members.map((member) => <article className="fanclub-member-row" key={member.user_id}><span className="fanclub-avatar">{member.display_name.slice(0, 1).toUpperCase()}</span><div><strong>{member.display_name}</strong><small>@{member.username} · Joined {timeLabel(member.joined_at)}</small></div>{clubSettings?.show_badges !== false && <span className="fanclub-level">LV {member.fan_level}</span>}
                      {isOwner && <select className="fanclub-level-select" aria-label={'Set ' + member.display_name + ' Fan Club level'} value={member.fan_level} onChange={(event) => void updateMemberLevel(member.user_id, Number(event.target.value))}>{Array.from({ length: 50 }, (_, index) => index + 1).map((level) => <option key={level} value={level}>Level {level}</option>)}</select>}
                      {isOwner && member.user_id !== selectedClub.creator_id && <button className="fanclub-remove-member" onClick={() => void removeMember(member.user_id)}>Remove</button>}</article>)}</div>
                    </section>
                  )}

                  {activeTab === 'Heart Me' && !detailLoading && (
                    <section className="panel-card fanclub-content-panel fanclub-heartme-panel">
                      <div className="eyebrow">A COMMUNITY SIGNATURE</div><h2>{heartMe?.symbol ?? '♡'} {heartMe?.name ?? 'Heart Me'}</h2>
                      <p className="studio-muted">{heartMe?.description ?? 'A unique Heart Me can be created by this Fan Club and shaped by contributions from its members.'}</p>
                      {isOwner && <form className="fanclub-heart-settings" onSubmit={saveHeartMe}>
                        <div className="eyebrow">CREATE YOUR CLUB’S HEART ME</div>
                        <label className="field-label">Community name<input className="text-field" value={heartNameDraft} onChange={(event) => setHeartNameDraft(event.target.value)} maxLength={50} /></label>
                        <label className="field-label">Meaning<textarea className="text-area" value={heartDescriptionDraft} onChange={(event) => setHeartDescriptionDraft(event.target.value)} maxLength={240} rows={2} /></label>
                        <div className="fanclub-heart-choice-row">{heartChoices.map((symbol) => <button type="button" key={symbol} className={heartSymbolDraft === symbol ? 'selected' : ''} onClick={() => setHeartSymbolDraft(symbol)}>{symbol}</button>)}</div>
                        <button className="button button-primary" type="submit" disabled={busy}>Save Heart Me identity</button>
                      </form>}
                      {heartMe ? <>
                        <div className="fanclub-heart-totals">{Object.entries(heartTotals).sort((a, b) => b[1] - a[1]).map(([symbol, total]) => <span key={symbol}>{symbol} <strong>{total}</strong></span>)}{!heartContributions.length && <span>No fan contributions yet.</span>}</div>
                        <form className="fanclub-heart-contribute" onSubmit={contributeHeart}>
                          <div className="eyebrow">{myContribution ? 'UPDATE YOUR CONTRIBUTION' : 'ADD YOUR HEART TO THE COMMUNITY'}</div>
                          <div className="fanclub-heart-choice-row">{heartChoices.map((symbol) => <button type="button" key={symbol} className={heartSymbolDraft === symbol ? 'selected' : ''} onClick={() => setHeartSymbolDraft(symbol)}>{symbol}</button>)}</div>
                          <input className="text-field" value={heartNoteDraft} onChange={(event) => setHeartNoteDraft(event.target.value)} placeholder="Add a short message for the community (optional)" maxLength={180} />
                          <button className="button button-primary" type="submit" disabled={busy}>{myContribution ? 'Update my heart' : 'Add my heart'}</button>
                        </form>
                        <div className="fanclub-heart-wall">{heartContributions.map((contribution) => <article key={contribution.user_id}><span>{contribution.heart_symbol}</span><div><strong>{contribution.display_name}</strong><small>{contribution.note || 'Part of this community'}</small></div></article>)}</div>
                      </> : <div className="studio-empty">{isOwner ? 'Save your community Heart Me identity to open member contributions.' : 'The creator has not created this Fan Club’s Heart Me yet.'}</div>}
                      <p className="studio-note">Heart Me contributions are a community expression feature. They do not spend coins or create a payment.</p>
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
      <p className="fanclub-footer-note">Fan Club membership and Heart Me are free community features in this version. Paid subscriptions, creator payouts and recurring billing are not enabled by this implementation.</p>
    </div>
  )
}
