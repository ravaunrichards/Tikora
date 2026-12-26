import type { ProfileLayoutId } from './profile-layouts'
import { DEFAULT_PROFILE_LAYOUT, PROFILE_LAYOUTS } from './profile-layouts'

type Props = {
  savedLayout: ProfileLayoutId
  selectedLayout: ProfileLayoutId
  onSelect: (layout: ProfileLayoutId) => void
  onReset: () => void
  onSave: () => void
  saving: boolean
}

export default function ProfileLayoutStudio({ savedLayout, selectedLayout, onSelect, onReset, onSave, saving }: Props) {
  const selected = PROFILE_LAYOUTS.find((layout) => layout.id === selectedLayout) ?? PROFILE_LAYOUTS[0]
  const saved = PROFILE_LAYOUTS.find((layout) => layout.id === savedLayout) ?? PROFILE_LAYOUTS[0]
  const changed = selectedLayout !== savedLayout
  return (
    <section className="profile-layout-studio" aria-labelledby="profile-layout-studio-title">
      <header className="profile-layout-studio-heading">
        <div><span className="eyebrow">PROFILE DESIGN COLLECTION</span><h2 id="profile-layout-studio-title">Profile Layout Studio</h2><p>Preview a profile structure, then save it to your Tikora account. Your content and relationships stay unchanged.</p></div>
        <div className="profile-layout-save-status"><small>Saved layout</small><strong>{saved.name}</strong></div>
      </header>
      <div className="profile-layout-current-preview">
        <div className="profile-layout-miniature" data-layout={selectedLayout} aria-hidden="true"><i className="mini-cover"/><i className="mini-avatar"/><i className="mini-lines"/><i className="mini-stats"/><i className="mini-grid"/></div>
        <div className="profile-layout-preview-copy"><span className="profile-layout-preview-label">PROFILE PREVIEW</span><strong>{selected.name}</strong><small>{selected.description}</small><span className={changed ? 'profile-layout-unsaved' : 'profile-layout-saved'}>{changed ? 'Preview only · Save to keep this layout' : 'This is your saved profile layout'}</span></div>
        <div className="profile-layout-preview-actions">{changed && <button type="button" className="button button-outline" onClick={onReset} disabled={saving}>Reset</button>}<button type="button" className="button button-primary" onClick={onSave} disabled={saving || !changed}>{saving ? 'Saving layout…' : changed ? 'Save layout' : 'Layout saved'}</button></div>
      </div>
      {selectedLayout !== DEFAULT_PROFILE_LAYOUT && <p className="profile-layout-original-reminder">Your original Tikora profile always remains available. Switching layouts does not change your posts, profile details, followers, friends or privacy settings.</p>}
      <div className="profile-layout-gallery-heading"><div><strong>Available profile layouts</strong><span>17 layouts · Switch and save whenever you like</span></div><span className="profile-layout-no-fee">No switching fees</span></div>
      <div className="profile-layout-gallery">
        {PROFILE_LAYOUTS.map((layout) => {
          const active = selectedLayout === layout.id
          const isSaved = savedLayout === layout.id
          return <button key={layout.id} type="button" className={'profile-layout-option' + (active ? ' selected' : '')} data-layout={layout.id} aria-pressed={active} onClick={() => onSelect(layout.id)}>
            <span className="profile-layout-option-preview" data-layout={layout.id} aria-hidden="true"><i className="option-cover"/><i className="option-avatar"/><i className="option-lines"/><i className="option-stats"/><i className="option-content"/></span>
            <span className="profile-layout-option-info"><strong>{layout.name}</strong><small>{layout.family}</small><span>{layout.description}</span><em>References: {layout.references}</em></span>
            <span className="profile-layout-option-footer"><span>{isSaved ? 'Saved' : active ? 'Previewing' : 'Preview layout'}</span><b>{active ? '✓' : '→'}</b></span>
          </button>
        })}
      </div>
    </section>
  )
}
