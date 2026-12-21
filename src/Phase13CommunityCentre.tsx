import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './phase13-community.css'

type TeamRow = { id: string; name: string; slug: string; description: string; created_at: string }
type InviteRow = { id: string; team_id: string; inviter_id: string; created_at: string }
type AchievementRow = { achievement_key: string; progress_value: number; earned_at: string | null; catalog?: { title?: string; description?: string; category?: string; target_value?: number } }

type Props = { session: Session | null; onNotify?: (message: string) => void }

export default function Phase13CommunityCentre({ session, onNotify }: Props) {
  const [teams, setTeams] = useState<TeamRow[]>([])
  const [invites, setInvites] = useState<InviteRow[]>([])
  const [achievements, setAchievements] = useState<AchievementRow[]>([])
  const [streaks, setStreaks] = useState<Array<{ streak_type: string; current_count: number; longest_count: number; last_activity_date: string | null }>>([])
  const [rangersEnabled, setRangersEnabled] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [teamSlug, setTeamSlug] = useState('')
  const [teamDescription, setTeamDescription] = useState('')
  const [teamInviteTarget, setTeamInviteTarget] = useState('')
  const [teamInviteId, setTeamInviteId] = useState('')
  const [rangersStatement, setRangersStatement] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase || !session) return
    const db = supabase as any
    await db.rpc('tikora_refresh_team_achievement_progress')
    const [teamResult, inviteResult, achievementResult, streakResult, rangerResult] = await Promise.all([
      db.from('tikora_team_memberships').select('team_id,tikora_community_teams(id,name,slug,description,created_at)').eq('user_id', session.user.id).eq('status', 'active'),
      db.from('tikora_team_invitations').select('id,team_id,inviter_id,created_at').eq('invitee_id', session.user.id).eq('status', 'pending').order('created_at', { ascending: false }),
      db.from('tikora_user_achievements').select('achievement_key,progress_value,earned_at').eq('user_id', session.user.id),
      db.from('tikora_streaks').select('streak_type,current_count,longest_count,last_activity_date').or('owner_id.eq.' + session.user.id + ',partner_id.eq.' + session.user.id).order('updated_at', { ascending: false }),
      db.from('tikora_rangers_programme_config').select('enabled').eq('id', true).maybeSingle(),
    ])
    if (teamResult.error) setError(teamResult.error.message)
    else setTeams((teamResult.data ?? []).map((row: any) => row.tikora_community_teams).filter(Boolean))
    if (!inviteResult.error) setInvites(inviteResult.data ?? [])
    if (!achievementResult.error) setAchievements(achievementResult.data ?? [])
    if (!streakResult.error) setStreaks(streakResult.data ?? [])
    setRangersEnabled(rangerResult.data?.enabled === true)
  }, [session])

  useEffect(() => { void load() }, [load])

  async function createTeam(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session) return
    setBusy(true); setError('')
    const { error: rpcError } = await (supabase as any).rpc('tikora_create_community_team', {
      p_name: teamName, p_slug: teamSlug.trim().toLowerCase(), p_description: teamDescription,
    })
    setBusy(false)
    if (rpcError) { setError(rpcError.message); return }
    setTeamName(''); setTeamSlug(''); setTeamDescription('')
    onNotify?.('Team created successfully.')
    await load()
  }

  async function inviteMember(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session || !teamInviteId || !teamInviteTarget.trim()) return
    setBusy(true); setError('')
    const db = supabase as any
    const { data: target, error: lookupError } = await db.from('profiles').select('id').eq('username', teamInviteTarget.trim().replace(/^@/, '')).maybeSingle()
    if (lookupError || !target?.id) { setBusy(false); setError(lookupError?.message || 'Tikora account not found.'); return }
    const { error: rpcError } = await db.rpc('tikora_invite_team_member', { p_team_id: teamInviteId, p_invitee: target.id })
    setBusy(false)
    if (rpcError) setError(rpcError.message)
    else { setTeamInviteTarget(''); onNotify?.('Team invitation sent.'); await load() }
  }

  async function respondInvite(id: string, accept: boolean) {
    if (!supabase) return
    setBusy(true)
    const { error: rpcError } = await (supabase as any).rpc('tikora_respond_team_invitation', { p_invitation_id: id, p_accept: accept })
    setBusy(false)
    if (rpcError) setError(rpcError.message)
    else { onNotify?.(accept ? 'Team invitation accepted.' : 'Team invitation declined.'); await load() }
  }

  async function leaveTeam(id: string) {
    if (!supabase) return
    if (!window.confirm('Leave this team? A team leader must transfer leadership first.')) return
    setBusy(true)
    const { error: rpcError } = await (supabase as any).rpc('tikora_leave_community_team', { p_team_id: id })
    setBusy(false)
    if (rpcError) setError(rpcError.message)
    else { onNotify?.('You left the team.'); await load() }
  }

  async function applyRangers(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError('')
    const { error: rpcError } = await (supabase as any).rpc('tikora_apply_rangers', { p_statement: rangersStatement })
    setBusy(false)
    if (rpcError) setError(rpcError.message)
    else { setRangersStatement(''); onNotify?.('Rangers application submitted.'); await load() }
  }

  if (!session) return <section className="phase13-shell"><h1>Teams & Community</h1><p>Sign in to manage teams, invitations and achievements.</p></section>

  return <main className="phase13-shell">
    <header className="phase13-heading"><div><span className="phase13-eyebrow">COMMUNITY PARTICIPATION</span><h1>Teams, Rangers & Achievements</h1><p>Build teams, participate in your community and track earned milestones.</p></div></header>
    {error && <div className="phase13-error" role="alert">{error}</div>}
    <section className="phase13-panel">
      <div className="phase13-section-title"><div><span className="phase13-eyebrow">YOUR COMMUNITY</span><h2>My teams</h2></div><span>{teams.length} teams</span></div>
      <div className="phase13-team-grid">
        {teams.map(team => <article className="phase13-team-card" key={team.id}><h3>{team.name}</h3><p>{team.description || 'A Tikora community team.'}</p><small>/{team.slug}</small><button type="button" disabled={busy} onClick={() => void leaveTeam(team.id)}>Leave team</button></article>)}
        {!teams.length && <p className="phase13-muted">You have not joined a team yet. Create one or accept an invitation.</p>}
      </div>
      <form className="phase13-form" onSubmit={inviteMember}>
        <h3>Invite a member</h3>
        <label>Choose team<select required value={teamInviteId} onChange={e => setTeamInviteId(e.target.value)}><option value="">Select your team</option>{teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
        <label>Tikora username<input required value={teamInviteTarget} onChange={e => setTeamInviteTarget(e.target.value)} placeholder="@username" /></label>
        <button className="phase13-primary" type="submit" disabled={busy || !teams.length}>{busy ? 'Please wait…' : 'Send invitation'}</button>
      </form>
      <form className="phase13-form" onSubmit={createTeam}>
        <h3>Create a team</h3>
        <label>Team name<input required minLength={2} maxLength={40} value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="e.g. Island Creators" /></label>
        <label>Team handle<input required minLength={3} maxLength={40} pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" value={teamSlug} onChange={e => setTeamSlug(e.target.value.toLowerCase())} placeholder="island-creators" /></label>
        <label>Description<textarea maxLength={500} value={teamDescription} onChange={e => setTeamDescription(e.target.value)} placeholder="What brings your team together?" /></label>
        <button className="phase13-primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Create team'}</button>
      </form>
    </section>
    <section className="phase13-panel">
      <div className="phase13-section-title"><div><span className="phase13-eyebrow">INVITATIONS</span><h2>Team invitations</h2></div><span>{invites.length} pending</span></div>
      {invites.map(invite => <div className="phase13-invite" key={invite.id}><span>Team invitation</span><div><button disabled={busy} onClick={() => void respondInvite(invite.id, true)}>Accept</button><button className="phase13-secondary" disabled={busy} onClick={() => void respondInvite(invite.id, false)}>Decline</button></div></div>)}
      {!invites.length && <p className="phase13-muted">No pending invitations.</p>}
    </section>
    <section className="phase13-panel">
      <div className="phase13-section-title"><div><span className="phase13-eyebrow">RANGERS PROGRAMME</span><h2>Become a Ranger</h2></div><span className={rangersEnabled ? 'phase13-status-live' : 'phase13-status-pending'}>{rangersEnabled ? 'Applications open' : 'Awaiting approved rules'}</span></div>
      <p>The programme structure supports eligibility, responsibilities, progression and rewards. Applications remain closed until the project owner approves the rules and an administrator publishes them.</p>
      <form className="phase13-form" onSubmit={applyRangers}>
        <label>Why would you like to join?<textarea required minLength={30} maxLength={2000} value={rangersStatement} onChange={e => setRangersStatement(e.target.value)} placeholder="Describe your community experience and how you would contribute." /></label>
        <button className="phase13-primary" disabled={busy || !rangersEnabled}>Submit Rangers application</button>
      </form>
    </section>
    <section className="phase13-panel">
      <div className="phase13-section-title"><div><span className="phase13-eyebrow">DAILY PARTICIPATION</span><h2>Streaks</h2></div></div>
      <p className="phase13-muted">Streaks update from verified platform activity. Repeated client submissions do not increase a streak.</p>
      <div className="phase13-streak-grid">{streaks.map((streak,i) => <article key={streak.streak_type + i}><strong>{streak.current_count}</strong><span>{streak.streak_type} streak</span><small>Best: {streak.longest_count} days</small></article>)}{!streaks.length && <p className="phase13-muted">Your activity streaks will appear here when supported activity events are recorded.</p>}</div>
    </section>
    <section className="phase13-panel">
      <div className="phase13-section-title"><div><span className="phase13-eyebrow">NON-SPENDING MILESTONES</span><h2>Achievements</h2></div></div>
      <p className="phase13-muted">Community achievements are earned through participation, not coin purchases or spending.</p>
      <div className="phase13-achievement-grid">{achievements.map(item => <article key={item.achievement_key}><strong>{item.achievement_key.replaceAll('_',' ')}</strong><span>{item.progress_value} progress</span><small>{item.earned_at ? 'Earned' : 'In progress'}</small></article>)}{!achievements.length && <p className="phase13-muted">No achievements recorded yet. Your progress will appear as platform activity is verified.</p>}</div>
    </section>
  </main>
}
