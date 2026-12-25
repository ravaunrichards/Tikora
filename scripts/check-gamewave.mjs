import fs from 'node:fs'
import assert from 'node:assert/strict'

const app = fs.readFileSync('src/App.tsx', 'utf8')
const dock = fs.readFileSync('src/GameWaveDock.tsx', 'utf8')
const styles = fs.readFileSync('src/gamewave.css', 'utf8')
const livekit = fs.readFileSync('src/lib/livekit.ts', 'utf8')

assert.match(app, /import GameWaveDock from '\.\/GameWaveDock'/, 'GameWave dock must be imported by the existing app')
assert.match(app, /activeRoom\.mode === 'Mobile gaming' && activeRoom\.canPublish/, 'GameWave must be scoped to authorized gaming publishers')
assert.match(app, /onToggleShare=\{\(\) => void toggleLiveScreenShare\(\)\}/, 'GameWave screen sharing must use the existing LiveKit screen-share path')
assert.match(app, /onToggleMicrophone=\{\(\) => void toggleLiveMicrophone\(\)\}/, 'GameWave microphone must use the existing LIVE microphone path')
assert.match(app, /onToggleCamera=\{\(\) => void toggleLiveCamera\(\)\}/, 'GameWave camera must use the existing LIVE camera path')
assert.match(app, /!gameWaveChatVisible && activeRoom\.mode === 'Mobile gaming'/, 'Hiding gaming chat must expand the stage workspace')
assert.match(app, /gamewave-chat-hidden/, 'Gaming chat visibility must be wired to the chat panel')
assert.match(dock, /navigator\.getGamepads/, 'Controller monitoring must use the Gamepad API')
assert.match(dock, /gamepadconnected/, 'Controller connection events must be handled')
assert.match(dock, /tikora\.gamewave\.controller-monitoring\.v1/, 'Controller monitoring preference must persist')
assert.match(dock, /tikora\.gamewave\.layout\.v1/, 'Layout preference must persist')
assert.match(dock, /does not take over controls in other apps or games/, 'Controller capability limits must be explicit')
assert.match(styles, /\.gamewave-dock\{position:relative/, 'The control dock must stay in document flow instead of overlaying gameplay')
assert.match(styles, /\.room-workspace\.is-gamewave-chat-hidden\{grid-template-columns:minmax\(0,1fr\)\}/, 'Hidden chat must release the chat column')
assert.match(livekit, /getDisplayMedia/, 'Screen capture support must be feature-detected')
assert.match(livekit, /Track\.Source\.ScreenShare/, 'Account media-session resolution must prefer an active gameplay screen-share session')
assert.match(livekit, /Supabase roster remains the/, 'Companion media sessions must not replace the canonical Supabase participant roster')
assert.match(livekit, /Native Android gameplay capture is not enabled/, 'Unsupported native Android capture must not be reported as available')

console.log('GameWave contract checks passed.')
