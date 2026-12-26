import { useMemo, useState } from 'react'
import type { ProfileLayoutId } from './profile-layouts'
import { DEFAULT_PROFILE_LAYOUT, PROFILE_LAYOUTS } from './profile-layouts'

type Props = {
  savedLayout: ProfileLayoutId
  selectedLayout: ProfileLayoutId
  onSelect: (layout: ProfileLayoutId) => void
  onReset: () => void
  onSave: () => void
  saving: boolean
  onClose: () => void
  profileName: string
  username: string
  bio: string
  avatarUrl: string
  coverUrl: string
}

const categories = ['All designs', 'Social connections', 'Video and entertainment', 'LIVE broadcasting', 'Work and portfolio', 'Photography and visual work', 'Communities and discussion', 'Music and audio', 'Creator support', 'Gaming and esports', 'Writing and publishing', 'Events and groups', 'Fitness and wellbeing', 'Friendship and discovery', 'Messaging and contact', 'Regional social networks', 'Meetings and virtual communities']

function PreviewCard({ layoutId, profileName, username, bio, avatarUrl, coverUrl, compact = false }: {
  layoutId: ProfileLayoutId; profileName: string; username: string; bio: string; avatarUrl: string; coverUrl: string; compact?: boolean
}) {
  const layout = PROFILE_LAYOUTS.find((item) => item.id === layoutId) ?? PROFILE_LAYOUTS[0]
  return <article className={'pls-live-preview profile-layout-' + layoutId + (compact ? ' compact' : '')} data-layout={layoutId}>
    <div className="pls-cover" style={coverUrl ? { backgroundImage: 'linear-gradient(180deg,rgba(5,9,20,.06),rgba(5,9,20,.52)),url("' + coverUrl.replace(/"/g, '%22') + '")' } : undefined}>
      <span className="pls-cover-label">TIKORA</span>
    </div>
    <div className="pls-preview-identity">
      <img className="pls-avatar" src={avatarUrl} alt="" />
      <div className="pls-identity-copy"><strong>{profileName}</strong><span>@{username}</span><p>{bio || 'Your bio will appear here. Tell your community what makes you, you.'}</p></div>
      <button type="button" className="pls-follow-button" tabIndex={-1}>Follow</button>
    </div>
    <div className="pls-stats"><span><b>128</b> Posts</span><span><b>2.4K</b> Followers</span><span><b>386</b> Following</span></div>
    <div className="pls-tabs"><b>Posts</b><span>About</span><span>Media</span><span>Community</span></div>
    <div className="pls-post-grid"><div className="pls-post-tile tile-one"><i>✦</i><small>Featured moment</small></div><div className="pls-post-tile tile-two"><i>◈</i><small>Creator update</small></div><div className="pls-post-tile tile-three"><i>▶</i><small>Latest video</small></div></div>
    <div className="pls-preview-foot">{layout.name} · Preview only</div>
  </article>
}

export default function ProfileLayoutStudio({ savedLayout, selectedLayout, onSelect, onReset, onSave, saving, onClose, profileName, username, bio, avatarUrl, coverUrl }: Props) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All designs')
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [compare, setCompare] = useState(false)
  const selected = PROFILE_LAYOUTS.find((layout) => layout.id === selectedLayout) ?? PROFILE_LAYOUTS[0]
  const saved = PROFILE_LAYOUTS.find((layout) => layout.id === savedLayout) ?? PROFILE_LAYOUTS[0]
  const changed = selectedLayout !== savedLayout
  const visibleLayouts = useMemo(() => PROFILE_LAYOUTS.filter((layout) => {
    const matchesCategory = category === 'All designs' || layout.family === category
    const haystack = (layout.name + ' ' + layout.family + ' ' + layout.description + ' ' + layout.references).toLowerCase()
    return matchesCategory && haystack.includes(query.trim().toLowerCase())
  }), [category, query])
  return <div className="page-stack pls-page">
    <header className="pls-page-heading">
      <div><span className="eyebrow">TIKORA CREATOR EXPERIENCE</span><h1>Profile Layout Studio</h1><p>Explore the collection, preview your profile with your own details, then apply the design you love.</p></div>
      <button type="button" className="button button-outline" onClick={onClose}>← Back to Profile</button>
    </header>
    <section className="pls-workspace">
      <div className="pls-preview-column">
        <div className="pls-section-heading"><div><span className="eyebrow">LIVE PREVIEW</span><h2>{selected.name}</h2><p>Your profile details are shown in this preview. Choosing a design does not publish or save it.</p></div><span className={changed ? 'pls-state pending' : 'pls-state saved'}>{changed ? 'UNSAVED PREVIEW' : 'ACTIVE DESIGN'}</span></div>
        <div className={'pls-device-stage ' + device}>
          <div className="pls-device-toolbar"><div className="pls-device-switch"><button type="button" className={device === 'desktop' ? 'active' : ''} onClick={() => setDevice('desktop')}>Desktop</button><button type="button" className={device === 'mobile' ? 'active' : ''} onClick={() => setDevice('mobile')}>Mobile</button></div><button type="button" className="pls-compare-toggle" aria-pressed={compare} onClick={() => setCompare((value) => !value)}>{compare ? 'Hide comparison' : 'Compare with saved'}</button></div>
          <PreviewCard layoutId={selectedLayout} profileName={profileName} username={username} bio={bio} avatarUrl={avatarUrl} coverUrl={coverUrl} />
        </div>
        {compare && <div className="pls-compare-panel"><div><span className="eyebrow">CURRENTLY SAVED</span><strong>{saved.name}</strong><PreviewCard compact layoutId={savedLayout} profileName={profileName} username={username} bio={bio} avatarUrl={avatarUrl} coverUrl={coverUrl} /></div><div><span className="eyebrow">NEW PREVIEW</span><strong>{selected.name}</strong><PreviewCard compact layoutId={selectedLayout} profileName={profileName} username={username} bio={bio} avatarUrl={avatarUrl} coverUrl={coverUrl} /></div></div>}
        <div className="pls-save-bar"><div><strong>{changed ? 'Ready to apply this design?' : 'Your active profile design'}</strong><span>{changed ? 'Your current profile stays unchanged until you confirm.' : 'This is the design currently saved to your account.'}</span></div><div>{changed && <button type="button" className="button button-outline" onClick={onReset} disabled={saving}>Discard preview</button>}<button type="button" className="button button-primary" onClick={onSave} disabled={saving || !changed}>{saving ? 'Applying…' : changed ? 'Apply profile design' : 'Currently applied'}</button></div></div>
        <p className="pls-preserve-note">Your posts, followers, friends, profile information and privacy settings are preserved when changing layouts. Your original Tikora design is always available.</p>
      </div>
      <aside className="pls-gallery-column">
        <div className="pls-gallery-top"><span className="eyebrow">DESIGN LIBRARY</span><h2>Choose your style</h2><p>{PROFILE_LAYOUTS.length} curated layouts inspired by profile patterns across social platforms.</p></div>
        <label className="pls-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search designs or platforms" aria-label="Search profile designs" /></label>
        <label className="pls-filter-label" htmlFor="pls-category">Browse category</label><select id="pls-category" className="text-field" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select>
        <div className="pls-gallery-count">{visibleLayouts.length} designs shown</div>
        <div className="pls-layout-list">{visibleLayouts.map((layout) => <button type="button" key={layout.id} className={'pls-layout-choice' + (selectedLayout === layout.id ? ' selected' : '')} onClick={() => onSelect(layout.id)} aria-pressed={selectedLayout === layout.id}>
          <span className="pls-choice-art" data-layout={layout.id}><i/><b/><em/><small/></span><span className="pls-choice-copy"><strong>{layout.name}</strong><small>{layout.family}</small><span>{layout.description}</span></span><span className="pls-choice-check">{selectedLayout === layout.id ? '✓' : '›'}</span>
        </button>)}
        {!visibleLayouts.length && <div className="pls-empty">No designs match that search. Try another keyword or category.</div>}</div>
        <div className="pls-original-card"><strong>Always available: Original Tikora</strong><p>Return to the original Tikora profile design at any time.</p><button type="button" className="button button-outline full-button" onClick={() => onSelect(DEFAULT_PROFILE_LAYOUT)}>Preview Original Tikora</button></div>
      </aside>
    </section>
  </div>
}
