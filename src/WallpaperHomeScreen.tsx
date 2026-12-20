import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useSavedState } from './lib/storage'
import { supabase } from './lib/supabase'
import './wallpaper-home.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type Theme = 'dark' | 'amoled' | 'light'
type Layout = 'comfortable' | 'compact' | 'immersive'
type Wallpaper = { id: string; name: string; category: string; background: string; preview: string }
const wallpapers: Wallpaper[] = [
  { id: 'aurora', name: 'Aurora Flow', category: 'Abstract', background: 'radial-gradient(ellipse at 18% 22%,rgba(63,226,218,.58),transparent 35%),radial-gradient(ellipse at 78% 18%,rgba(164,91,255,.58),transparent 38%),linear-gradient(135deg,#10152f,#241a49 55%,#102c3b)', preview: 'linear-gradient(135deg,#102c3b,#6e52a7,#48cfc4)' },
  { id: 'pink-nebula', name: 'Pink Nebula', category: 'Abstract', background: 'radial-gradient(ellipse at 72% 25%,rgba(255,90,164,.65),transparent 35%),radial-gradient(ellipse at 20% 80%,rgba(121,91,255,.55),transparent 40%),linear-gradient(135deg,#190f2c,#46204d 55%,#171a3c)', preview: 'linear-gradient(135deg,#171a3c,#b64f93,#5a4b9f)' },
  { id: 'ocean-glass', name: 'Ocean Glass', category: 'Nature', background: 'radial-gradient(ellipse at 50% 0%,rgba(104,226,231,.45),transparent 45%),linear-gradient(150deg,#071c31,#0d5262 55%,#10233d)', preview: 'linear-gradient(135deg,#071c31,#0d8190,#10233d)' },
  { id: 'golden-hour', name: 'Golden Hour', category: 'Nature', background: 'radial-gradient(ellipse at 70% 20%,rgba(255,202,113,.7),transparent 36%),linear-gradient(145deg,#3b1f3e,#a34e57 55%,#e3a36a)', preview: 'linear-gradient(135deg,#3b1f3e,#a34e57,#e3a36a)' },
  { id: 'midnight-grid', name: 'Midnight Grid', category: 'Minimal', background: 'linear-gradient(rgba(95,120,190,.11) 1px,transparent 1px),linear-gradient(90deg,rgba(95,120,190,.11) 1px,transparent 1px),linear-gradient(135deg,#090d1b,#161d37)', preview: 'linear-gradient(135deg,#090d1b,#161d37)' },
  { id: 'violet-dream', name: 'Violet Dream', category: 'Minimal', background: 'radial-gradient(ellipse at 25% 20%,rgba(184,139,255,.52),transparent 40%),linear-gradient(135deg,#17142d,#38265d 58%,#111a31)', preview: 'linear-gradient(135deg,#17142d,#8055ba,#111a31)' },
  { id: 'coral-wave', name: 'Coral Wave', category: 'Nature', background: 'radial-gradient(ellipse at 75% 75%,rgba(255,133,117,.55),transparent 38%),linear-gradient(135deg,#172d48,#7b4960 58%,#e18b70)', preview: 'linear-gradient(135deg,#172d48,#7b4960,#e18b70)' },
  { id: 'emerald-night', name: 'Emerald Night', category: 'Minimal', background: 'radial-gradient(ellipse at 30% 25%,rgba(61,198,148,.42),transparent 38%),linear-gradient(135deg,#071b1b,#123d39 58%,#101b2b)', preview: 'linear-gradient(135deg,#071b1b,#123d39,#101b2b)' },
]
const categories = ['All', 'Abstract', 'Nature', 'Minimal', 'My uploads']
const fallback = { wallpaperId: 'aurora', customImage: '', theme: 'dark' as Theme, layout: 'comfortable' as Layout }

export function applyTikoraSavedAppearance() {
  try {
    const stored = JSON.parse(window.localStorage.getItem('tikora.wallpaper-home.v1') || 'null') as typeof fallback | null
    const current = stored ?? fallback
    const wallpaper = wallpapers.find((item) => item.id === current.wallpaperId) ?? wallpapers[0]
    document.documentElement.style.setProperty('--tikora-home-wallpaper', current.customImage ? `url("${current.customImage}")` : wallpaper.background)
    document.documentElement.dataset.tikoraTheme = current.theme
    document.documentElement.dataset.tikoraLayout = current.layout
  } catch {
    // A damaged local preference must never prevent Tikora from rendering.
  }
}

export default function WallpaperHomeScreen({ session, onNotify }: { session: Session | null; onNotify: (message: string) => void }) {
  const [saved, setSaved] = useSavedState('tikora.wallpaper-home.v1', fallback)
  const [category, setCategory] = useState('All')
  const [saving, setSaving] = useState(false)
  const [remoteReady, setRemoteReady] = useState(false)
  const selected = wallpapers.find((item) => item.id === saved.wallpaperId) ?? wallpapers[0]
  const activeBackground = saved.customImage ? `url("${saved.customImage}")` : selected.background
  const visibleWallpapers = useMemo(() => wallpapers.filter((item) => category === 'All' || item.category === category), [category])

  useEffect(() => {
    applyTikoraSavedAppearance()
  }, [activeBackground, saved.theme, saved.layout])

  useEffect(() => {
    let active = true
    async function load() {
      if (!session || !supabase) { setRemoteReady(true); return }
      const { data, error } = await supabase.from('account_preferences').select('home_wallpaper_id, home_theme, home_layout').eq('user_id', session.user.id).maybeSingle()
      if (!active) return
      if (!error && data) {
        setSaved((current) => ({
          ...current,
          wallpaperId: data.home_wallpaper_id || current.wallpaperId,
          theme: (['dark', 'amoled', 'light'].includes(data.home_theme ?? '') ? data.home_theme : current.theme) as Theme,
          layout: (['comfortable', 'compact', 'immersive'].includes(data.home_layout ?? '') ? data.home_layout : current.layout) as Layout,
        }))
      }
      setRemoteReady(true)
    }
    void load()
    return () => { active = false }
  }, [session?.user.id])

  async function savePreferences(next: typeof saved) {
    setSaved(next)
    if (!session || !supabase) {
      onNotify('Wallpaper saved on this device. Sign in to sync theme and layout preferences.')
      return
    }
    setSaving(true)
    const { error } = await supabase.from('account_preferences').upsert({
      user_id: session.user.id,
      home_wallpaper_id: next.customImage ? 'custom-upload' : next.wallpaperId,
      home_theme: next.theme,
      home_layout: next.layout,
    }, { onConflict: 'user_id' })
    setSaving(false)
    onNotify(error ? 'Saved on this device. Account sync is not available yet.' : 'Your Tikora home-screen preferences are synced.')
  }

  function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onNotify('Choose a JPG, PNG or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify('Choose an image smaller than 2 MB.')
      event.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const image = String(reader.result ?? '')
      setSaved((current) => ({ ...current, customImage: image }))
      onNotify('Custom wallpaper applied on this device.')
    }
    reader.onerror = () => onNotify('Tikora could not read that image. Try another file.')
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  function chooseWallpaper(item: Wallpaper) {
    void savePreferences({ ...saved, wallpaperId: item.id, customImage: '' })
  }

  return <div className="page-stack wallpaper-page">
    <div className="wallpaper-heading">
      <div><div className="eyebrow">MAKE TIKORA YOURS</div><h1>Wallpaper & Home Screen</h1><p>Give your Tikora home a look that feels like you.</p></div>
      <span className="wallpaper-sync">{saving ? 'Syncing…' : session && remoteReady ? 'Account sync ready' : 'Saved on this device'}</span>
    </div>
    <section className="wallpaper-preview panel-card">
      <div className="wallpaper-preview-art" style={{ background: activeBackground }}>
        <div className="wallpaper-preview-top"><span className="wallpaper-preview-brand">TIKORA</span><span>✦ PERSONAL SPACE</span></div>
        <div className="wallpaper-preview-center"><span className="wallpaper-preview-time">09:41</span><strong>Your world.<br/>Your vibe.</strong><small>HOME SCREEN PREVIEW</small></div>
        <div className="wallpaper-preview-dock"><i><TikoraIcon3D name="home" size={23} /></i><i><TikoraIcon3D name="live" size={23} /></i><i><TikoraIcon3D name="create" size={23} /></i><i><TikoraIcon3D name="fan-club" size={23} /></i><i><TikoraIcon3D name="profile" size={23} /></i></div>
      </div>
      <div className="wallpaper-preview-footer"><div><strong>{saved.customImage ? 'Your custom wallpaper' : selected.name}</strong><span>Preview updates as you customize.</span></div><button className="button button-outline" onClick={() => { void savePreferences(fallback) }}>Reset</button></div>
    </section>
    <section className="panel-card">
      <div className="section-heading-row compact"><div><div className="eyebrow">WALLPAPER LIBRARY</div><h2>Choose your background</h2></div><span className="period-chip">{wallpapers.length} wallpapers</span></div>
      <div className="wallpaper-categories">{categories.filter((item) => item !== 'My uploads' || Boolean(saved.customImage)).map((item) => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
      {category === 'My uploads' ? <div className="wallpaper-upload-empty">Your custom wallpaper is active on this device.</div> : <div className="wallpaper-grid">{visibleWallpapers.map((item) => <button key={item.id} className={'wallpaper-tile' + (!saved.customImage && saved.wallpaperId === item.id ? ' active' : '')} onClick={() => chooseWallpaper(item)}><span className="wallpaper-tile-art" style={{ background: item.preview }}><i><TikoraIcon3D name={!saved.customImage && saved.wallpaperId === item.id ? 'check' : 'create'} size={16} /></i></span><strong>{item.name}</strong><small>{item.category}</small></button>)}</div>}
      <div className="wallpaper-upload-row"><div><strong>Use your own photo</strong><span>JPG, PNG or WebP · up to 2 MB · stored on this device</span></div><label className="button button-primary wallpaper-upload-button">Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload}/></label></div>
      {saved.customImage && <button className="text-button wallpaper-remove" onClick={() => void savePreferences({ ...saved, customImage: '' })}>Remove custom photo</button>}
    </section>
    <section className="panel-card">
      <div className="section-heading-row compact"><div><div className="eyebrow">DISPLAY STYLE</div><h2>Theme & layout</h2></div></div>
      <div className="wallpaper-setting-grid">
        <div><strong>App theme</strong><span>Choose the overall appearance.</span><div className="wallpaper-choice-row">{(['dark','amoled','light'] as Theme[]).map((theme) => <button key={theme} className={saved.theme === theme ? 'selected' : ''} onClick={() => void savePreferences({ ...saved, theme })}>{theme === 'amoled' ? 'AMOLED' : theme[0].toUpperCase()+theme.slice(1)}</button>)}</div></div>
        <div><strong>Home layout</strong><span>Adjust the density of the home experience.</span><div className="wallpaper-choice-row">{(['comfortable','compact','immersive'] as Layout[]).map((layout) => <button key={layout} className={saved.layout === layout ? 'selected' : ''} onClick={() => void savePreferences({ ...saved, layout })}>{layout[0].toUpperCase()+layout.slice(1)}</button>)}</div></div>
      </div>
      <p className="wallpaper-footnote">{session ? 'Theme and layout sync to your Tikora account. Custom uploaded photos remain on this device.' : 'Sign in to sync theme and layout preferences across your devices.'}</p>
    </section>
  </div>
}
