import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'

type ThemePreset = { id: string; name: string; family: string; accent: string; surface: string; background: string; description: string }
const presets: ThemePreset[] = [
  { id: 'glass-horizon', name: 'Glass Horizon', family: 'Glassmorphism', accent: '#68d9d1', surface: '#17263b', background: '#091321', description: 'Translucent surfaces with cool aqua highlights.' },
  { id: 'titanium-prism', name: 'Titanium Prism', family: '3D Realistic', accent: '#a9c7e8', surface: '#202b3b', background: '#0c111b', description: 'Polished metallic depth and crisp contrast.' },
  { id: 'obsidian-atelier', name: 'Obsidian Atelier', family: 'Luxury', accent: '#d6b779', surface: '#29231f', background: '#100e0d', description: 'Warm gold accents on deep obsidian.' },
  { id: 'quiet-canvas', name: 'Quiet Canvas', family: 'Minimalist', accent: '#8bb6a4', surface: '#202a27', background: '#111715', description: 'A calm, restrained interface.' },
  { id: 'aurora-spectrum', name: 'Aurora Spectrum', family: 'Gradient', accent: '#b59aff', surface: '#25213e', background: '#100e20', description: 'Violet and teal energy with soft depth.' },
  { id: 'verdant-grove', name: 'Verdant Grove', family: 'Nature', accent: '#83c89b', surface: '#1c3027', background: '#0c1711', description: 'Organic greens and natural surfaces.' },
  { id: 'circuit-neon', name: 'Circuit Neon', family: 'Futuristic', accent: '#55e8f0', surface: '#102b35', background: '#07151c', description: 'Electric cyan for a high-tech look.' },
  { id: 'arcade-night', name: 'Arcade Night', family: 'Gaming', accent: '#ff70c8', surface: '#30203b', background: '#130d1b', description: 'Vibrant gaming-inspired contrast.' },
  { id: 'creator-studio', name: 'Creator Studio', family: 'Creator', accent: '#ff9a74', surface: '#34251f', background: '#17100e', description: 'A warm studio canvas for creators.' },
  { id: 'winter-frost', name: 'Winter Frost', family: 'Seasonal', accent: '#a9dcff', surface: '#1c2c3d', background: '#0b1521', description: 'Cool, clear winter tones.' },
  { id: 'accessible-balanced', name: 'Accessible Balanced', family: 'Accessibility', accent: '#ffe08a', surface: '#252a30', background: '#101419', description: 'Clear hierarchy and legible contrast.' },
  { id: 'contrast-pro', name: 'Contrast Pro', family: 'High Contrast', accent: '#fff36b', surface: '#080808', background: '#000000', description: 'Strong separation for demanding visibility.' },
]
const key = 'tikora.theme-studio.v1'
export default function TikoraThemesFeature({ session, onNotify, onClose }: { session: Session | null; onNotify: (message: string) => void; onClose: () => void }) {
  const [selected, setSelected] = useState(() => { try { return localStorage.getItem(key) || 'glass-horizon' } catch { return 'glass-horizon' } })
  const [favorites, setFavorites] = useState<string[]>([])
  const [filter, setFilter] = useState('All')
  const [customAccent, setCustomAccent] = useState('#68d9d1')
  const active = presets.find((theme) => theme.id === selected) || presets[0]
  useEffect(() => { try { localStorage.setItem(key, selected) } catch { /* Device storage may be unavailable. */ } }, [selected])
  function apply() {
    document.documentElement.style.setProperty('--tikora-theme-accent', customAccent || active.accent)
    document.documentElement.style.setProperty('--tikora-theme-surface', active.surface)
    document.documentElement.style.setProperty('--tikora-theme-background', active.background)
    document.documentElement.dataset.tikoraThemePreset = active.id
    onNotify(session ? 'Theme applied on this device. Account-wide theme sync will be enabled after the preference schema is connected.' : 'Theme applied on this device. Sign in to enable account-wide theme sync.')
  }
  const shown = presets.filter((theme) => (filter === 'All' || theme.family === filter || (filter === 'Favorites' && favorites.includes(theme.id))))
  return <main className="tikora-themes-feature" style={{ background: '#090e18', color: '#f5f7fb', minHeight: '100vh', padding: 'clamp(18px,4vw,42px)' }}>
    <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
      <div><div style={{ color: '#8ea4bd', letterSpacing: '.16em', fontSize: 11 }}>PERSONALIZATION STUDIO</div><h1 style={{ margin: '8px 0', fontSize: 'clamp(28px,4vw,42px)' }}>Tikora Themes</h1><p style={{ color: '#aebbd0', margin: 0 }}>Choose a visual identity and tune your interface.</p></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ border: '1px solid #34445a', borderRadius: 999, padding: '9px 13px', color: '#b9c9dc' }}>{session ? 'TIKORA ACCOUNT SESSION' : 'DEVICE PREVIEW'}</span>
        <button type="button" onClick={onClose} style={{ minHeight: 44, border: '1px solid #40536c', borderRadius: 12, padding: '10px 15px', color: '#f5f7fb', background: '#17263b', fontWeight: 750, cursor: 'pointer' }}>Back to TIKORA</button>
      </div>
    </header>
    <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,310px),1fr))', gap: 22, marginTop: 28 }}>
      <div style={{ background: active.background, border: '1px solid #34445a', borderRadius: 24, padding: 22, minHeight: 260 }}>
        <div style={{ color: active.accent, fontSize: 12, letterSpacing: '.15em' }}>LIVE PREVIEW</div><h2 style={{ fontSize: 28 }}>{active.name}</h2><p style={{ color: '#c2ccda' }}>{active.description}</p>
        <div style={{ background: active.surface, border: '1px solid #ffffff24', borderRadius: 18, padding: 18, marginTop: 24 }}><strong style={{ color: customAccent }}>{'TIKORA  ✦'}</strong><p style={{ marginBottom: 0, color: '#dce4ef' }}>Your community. Your creativity. Your style.</p></div>
      </div>
      <div style={{ background: '#121c2b', border: '1px solid #34445a', borderRadius: 24, padding: 22 }}>
        <h2 style={{ marginTop: 0 }}>Customize appearance</h2><label style={{ display: 'block', color: '#b9c9dc', marginBottom: 8 }}>Accent color</label><input aria-label="Custom accent color" type="color" value={customAccent} onChange={(event) => setCustomAccent(event.target.value)} style={{ width: '100%', height: 46, border: 0, background: 'transparent' }} />
        <button onClick={apply} style={{ marginTop: 20, border: 0, borderRadius: 12, padding: '12px 18px', background: customAccent, color: '#081018', fontWeight: 700, cursor: 'pointer' }}>Apply theme</button>
        <p style={{ color: '#91a2b9', fontSize: 12 }}>Selection is saved locally. Applying changes the shared Tikora theme accent variables for this session.</p>
      </div>
    </section>
    <section style={{ marginTop: 32 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>{['All','Favorites',...Array.from(new Set(presets.map((theme) => theme.family)))].map((item) => <button key={item} onClick={() => setFilter(item)} style={{ border: '1px solid #34445a', borderRadius: 999, padding: '8px 13px', background: filter === item ? '#263b53' : '#111b29', color: '#eaf0f8' }}>{item}</button>)}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14 }}>{shown.map((theme) => <article key={theme.id} style={{ background: '#121c2b', border: selected === theme.id ? '2px solid #80c9df' : '1px solid #34445a', borderRadius: 18, padding: 16 }}>
        <div style={{ height: 74, borderRadius: 12, background: 'linear-gradient(135deg,' + theme.background + ',' + theme.accent + ')' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><h3>{theme.name}</h3><button aria-label={favorites.includes(theme.id) ? 'Remove favorite' : 'Add favorite'} onClick={() => setFavorites((items) => items.includes(theme.id) ? items.filter((id) => id !== theme.id) : [...items, theme.id])} style={{ background: 'transparent', color: '#f4ce75', border: 0, fontSize: 20 }}>{favorites.includes(theme.id) ? '★' : '☆'}</button></div>
        <p style={{ color: '#9fb0c5', fontSize: 13 }}>{theme.family}</p><button onClick={() => { setSelected(theme.id); setCustomAccent(theme.accent) }} style={{ background: '#25364a', border: 0, color: 'white', borderRadius: 10, padding: '9px 12px' }}>{selected === theme.id ? 'Selected' : 'Preview theme'}</button>
      </article>)}</div>
    </section>
  </main>
}
