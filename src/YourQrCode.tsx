import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function YourQrCode({
  profileName,
  username,
  profileUrl,
  onNotify,
}: {
  profileName: string
  username: string
  profileUrl: string
  onNotify: (message: string) => void
}) {
  const [image, setImage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    setImage('')
    setError('')
    void QRCode.toDataURL(profileUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 280,
      color: { dark: '#111827', light: '#ffffff' },
    }).then((dataUrl) => {
      if (!cancelled) setImage(dataUrl)
    }).catch(() => {
      if (!cancelled) setError('The profile QR code could not be generated on this device.')
    })
    return () => { cancelled = true }
  }, [profileUrl])

  async function copyProfileLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.')
      await navigator.clipboard.writeText(profileUrl)
      onNotify('Tikora profile link copied.')
    } catch {
      onNotify('Copy is unavailable. Select the profile link to copy it manually.')
    }
  }

  function downloadQrCode() {
    if (!image) return
    const anchor = document.createElement('a')
    anchor.href = image
    anchor.download = 'tikora-' + (username || 'profile') + '-qr.png'
    anchor.click()
    onNotify('Your Tikora QR code was saved.')
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><div className="eyebrow">PERSONAL TOOLS</div><h1>Your QR Code</h1><p>Let people scan your code to open your Tikora profile link.</p></div>
      </div>
      <section className="panel-card qr-profile-card">
        <div className="qr-profile-copy"><div className="eyebrow">YOUR TIKORA PROFILE</div><h2>{profileName}</h2><p>@{username}</p></div>
        <div className="qr-code-frame">{image ? <img src={image} alt={'QR code linking to Tikora profile @' + username} /> : error ? <p role="alert">{error}</p> : <span>Preparing your QR code…</span>}</div>
        <code className="qr-profile-url">{profileUrl}</code>
        <div className="qr-actions">
          <button className="button button-primary" disabled={!image} onClick={downloadQrCode}>Download QR code</button>
          <button className="button button-outline" onClick={() => void copyProfileLink()}>Copy profile link</button>
          {typeof navigator.share === 'function' && <button className="button button-soft" onClick={() => void navigator.share({ title: 'Tikora profile', text: 'Find me on Tikora', url: profileUrl }).catch(() => undefined)}>Share</button>}
        </div>
      </section>
      <p className="studio-note">The QR code contains your Tikora profile link. Keep your account privacy settings in mind before sharing it publicly.</p>
    </div>
  )
}
