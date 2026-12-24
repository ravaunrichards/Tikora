import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8')
const app = await read('src/App.tsx')
const rootRecovery = await read('src/RootErrorRecovery.tsx')
const rootEntry = await read('src/main.tsx')
const screenBoundary = await read('src/ScreenRenderBoundary.tsx')
const renderDiagnostics = await read('src/lib/render-diagnostics.ts')
const diagnosticsEdge = await read('supabase/functions/system-diagnostics/index.ts')
const screenBoundary = await read('src/ScreenRenderBoundary.tsx')
const styles = await read('src/styles.css')
const packageJson = JSON.parse(await read('package.json'))
const workflow = await read('.github/workflows/ci.yml')

// A live room must be rendered above every known app-level modal/call layer.
const liveRule = styles.match(/\.live-room-overlay\s*\{([^}]+)\}/)
assert.ok(liveRule, 'LIVE room overlay positioning must be defined.')
const liveZ = Number(liveRule[1].match(/z-index:\s*(\d+)/)?.[1])
assert.ok(Number.isFinite(liveZ), 'LIVE room overlay must declare a numeric stacking level.')
const overlaySelectors = [
  ['.modal-backdrop', /\.modal-backdrop\s*\{([^}]+)\}/],
  ['.tikora-call-backdrop', /\.tikora-call-backdrop\s*\{([^}]+)\}/],
  ['.tikora-call-toast', /\.tikora-call-toast\s*\{([^}]+)\}/],
]
for (const [selector, pattern] of overlaySelectors) {
  const rule = styles.match(pattern)
  assert.ok(rule, 'Expected overlay style is missing: ' + selector)
  const layerZ = Number(rule[1].match(/z-index:\s*(\d+)/)?.[1])
  assert.ok(liveZ > layerZ, 'LIVE must stay above ' + selector + ' (' + layerZ + ').')
}
assert.ok(styles.includes('isolation: isolate;'), 'LIVE must establish its own stacking context.')
assert.ok(styles.includes('.live-room-overlay > .live-screen-fallback'), 'LIVE recovery must fill the room rather than collapse to a small control strip.')

// A render error inside the live-room subtree must not degrade to black with only bottom controls.
assert.ok(screenBoundary.includes('LIVE display stopped rendering.'), 'LIVE render failures must be visible.')
assert.ok(screenBoundary.includes('Retry LIVE display'), 'LIVE render failures must have an in-place retry action.')
assert.ok(screenBoundary.includes('this.props.onExit'), 'LIVE render recovery must retain the safe leave/end action.')
assert.ok(!/screen="LIVE room"[\s\S]{0,500}fallback=/.test(app), 'The outer LIVE boundary must use its visible recovery UI, not the legacy controls-only fallback.')

// A root-level React exception must never return null and silently black out the entire app.
assert.ok(rootRecovery.includes('app-render-fallback-card'), 'Root recovery must render a visible recovery card.')
assert.ok(rootRecovery.includes('Try to restore Tikora'), 'Root recovery must offer retry.')
assert.ok(rootRecovery.includes('Reload Tikora'), 'Root recovery must offer a full reload path.')
assert.ok(!/return\s+null\s*;?/.test(rootRecovery), 'Root recovery must never render null.')

// Root and LIVE screen React errors must report their component stack to Supabase.
assert.ok(rootEntry.includes("reportTikoraRenderError({"), 'The root error boundary must report render failures.')
assert.ok(screenBoundary.includes("reportTikoraRenderError({"), 'The LIVE screen boundary must report render failures.')
assert.ok(renderDiagnostics.includes("action: 'render_error'"), 'Render telemetry must use its dedicated endpoint action.')
assert.ok(renderDiagnostics.includes("report.boundary === 'root' ? 'root_render_failed' : 'live_screen_render_failed'"), 'Root and screen failures must remain distinguishable.')
assert.ok(diagnosticsEdge.includes("if (action === 'render_error')"), 'The Edge Function must accept render-error reports.')
assert.ok(diagnosticsEdge.includes("room_id: null"), 'Viewer render telemetry must not require host room ownership.')
assert.ok(diagnosticsEdge.includes('REDACTED_JWT'), 'Sensitive token-like strings must be redacted before storage.')

// Clear dialogs that were already open when the new room takes over.
const effectStart = app.indexOf('// A newly opened LIVE room takes ownership')
const effectEnd = app.indexOf('const giftRecipientOptions', effectStart)
const ownershipEffect = app.slice(effectStart, effectEnd)
assert.ok(effectStart >= 0 && effectEnd > effectStart, 'LIVE dialog cleanup effect must exist.')
for (const setter of ['setStudioOpen(false)', 'setCreateOpen(false)', 'setCreateMenuOpen(false)', 'setWalletOpen(false)', 'setGiftOpen(false)', 'setCommentsOpen(false)', 'setAuthOpen(false)', 'setPasswordRecoveryOpen(false)']) {
  assert.ok(ownershipEffect.includes(setter), 'LIVE takeover must close stale UI layer: ' + setter)
}
assert.ok(ownershipEffect.includes('[activeRoom?.id]'), 'Overlay cleanup must run when the active room changes.')

assert.equal(packageJson.scripts['check:live-render-recovery'], 'node scripts/check-live-render-recovery.mjs')
assert.ok(workflow.includes('npm run check:live-render-recovery'), 'CI must execute LIVE overlay/recovery regression checks.')
console.log('LIVE overlay priority, stale-dialog cleanup, visible render recovery and root-boundary recovery checks passed.')
