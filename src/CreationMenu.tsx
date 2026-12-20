import { TikoraIcon3D } from './TikoraIcon3D'
import './creation-menu.css'

type CreationMenuProps = {
  open: boolean
  onClose: () => void
  onTextPost: () => void
  onPhotoPost: () => void
  onVideoPost: () => void
  onGoLive: () => void
  onCreatorStudio: () => void
}

export default function CreationMenu({
  open,
  onClose,
  onTextPost,
  onPhotoPost,
  onVideoPost,
  onGoLive,
  onCreatorStudio,
}: CreationMenuProps) {
  if (!open) return null

  return (
    <div className="creation-menu-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="creation-menu-dialog" role="dialog" aria-modal="true" aria-labelledby="creation-menu-title">
        <div className="creation-menu-heading">
          <div>
            <span className="eyebrow">CREATE ON TIKORA</span>
            <h2 id="creation-menu-title">What would you like to create?</h2>
            <p>Choose a post format or open your LIVE creator tools.</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close create menu">×</button>
        </div>
        <div className="creation-menu-grid">
          <button type="button" className="creation-menu-option" onClick={onPhotoPost}>
            <span className="creation-menu-icon photo"><TikoraIcon3D name="image" size={34} /></span>
            <strong>Photo post</strong>
            <small>Take a photo or upload an image.</small>
          </button>
          <button type="button" className="creation-menu-option" onClick={onTextPost}>
            <span className="creation-menu-icon text"><TikoraIcon3D name="create" size={34} /></span>
            <strong>Text post</strong>
            <small>Share an update with optional media.</small>
          </button>
          <button type="button" className="creation-menu-option" onClick={onVideoPost}>
            <span className="creation-menu-icon video"><TikoraIcon3D name="video" size={34} /></span>
            <strong>Video post</strong>
            <small>Record a clip or upload a video.</small>
          </button>
          <button type="button" className="creation-menu-option" onClick={onGoLive}>
            <span className="creation-menu-icon live"><TikoraIcon3D name="live" size={34} /></span>
            <strong>Go LIVE</strong>
            <small>Start a real-time broadcast.</small>
          </button>
          <button type="button" className="creation-menu-option" onClick={onCreatorStudio}>
            <span className="creation-menu-icon studio"><TikoraIcon3D name="studio" size={34} /></span>
            <strong>Creator Studio</strong>
            <small>Manage effects, overlays and media.</small>
          </button>
        </div>
      </section>
    </div>
  )
}
