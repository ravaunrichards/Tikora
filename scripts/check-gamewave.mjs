import fs from 'node:fs'
import assert from 'node:assert/strict'

const app = fs.readFileSync('src/App.tsx', 'utf8')
const liveModule = fs.readFileSync('src/modules/live/index.ts', 'utf8')
const gameWaveFeature = fs.readFileSync('src/TikoraGameWaveFeature.tsx', 'utf8')
const stage = fs.readFileSync('src/TikoraLiveVideoStage.tsx', 'utf8')
const dock = fs.readFileSync('src/GameWaveDock.tsx', 'utf8')
const styles = fs.readFileSync('src/gamewave.css', 'utf8')
const fullscreenStyles = fs.readFileSync('src/feature-fullscreen.css', 'utf8')
const appStyles = fs.readFileSync('src/styles.css', 'utf8')
const livekit = fs.readFileSync('src/lib/livekit.ts', 'utf8')
const livekitToken = fs.readFileSync('supabase/functions/livekit-token/index.ts', 'utf8')
const nativeBridge = fs.readFileSync('src/lib/gamewave-native.ts', 'utf8')
const nativePlugin = fs.readFileSync('android-native/GameWaveCapturePlugin.kt', 'utf8')
const androidPreparation = fs.readFileSync('scripts/prepare-android.mjs', 'utf8')
const androidWorkflow = fs.readFileSync('.github/workflows/android.yml', 'utf8')
const gameWaveAccess = fs.readFileSync('supabase/functions/_shared/gamewave-access.mjs', 'utf8')

assert.match(gameWaveFeature, /TIKORA_PROFILE_SYNC_V1/);
assert.match(gameWaveFeature, /GAMEWAVE_PROFILE_SYNC_ACK_V1/);
assert.match(gameWaveFeature, /GAMEWAVE_READY_V1/, 'GameWave iframe must announce readiness so the parent can restore profile and session state after reload')
assert.match(gameWaveFeature, /setProfileSyncAttempt\(\(attempt\) => attempt \+ 1\)/, 'The parent must resend the current TIKORA session on every child readiness handshake')
assert.match(fullscreenStyles, /\.tikora-gamewave-feature > iframe\s*\{[^}]*flex:\s*1 1 0;[^}]*height:\s*0;/s, 'The GameWave iframe must use a zero-basis flex layout so the host header is subtracted exactly once')
assert.match(fullscreenStyles, /\.app-frame\.tikora-feature-fullscreen-gamewave > \.app-main > \.main-content\s*\{[^}]*overflow:\s*hidden;/s, 'Only the outer GameWave shell may clip; the iframe owns its document scroll')

assert.match(gameWaveFeature, /event\.origin !== GAMEWAVE_ORIGIN/);
assert.match(gameWaveFeature, /event\.source !== frameRef\.current\?\.contentWindow/);
assert.match(gameWaveFeature, /postMessage\([\s\S]*GAMEWAVE_ORIGIN/);
assert.match(app, /userId=\{session\?\.user\.id \?\? null\}/);
assert.match(app, /avatarUrl=\{profileAvatarUrl \|\| null\}/);
assert.match(app, /coverUrl=\{profileCoverUrl \|\| null\}/);
assert.match(app, /accessToken=\{session\?\.access_token \?\? null\}/, 'Integrated GameWave must receive the active TIKORA access token');
assert.match(app, /supabaseUrl=\{import\.meta\.env\.VITE_SUPABASE_URL \|\| ''\}/, 'Integrated GameWave must use the canonical TIKORA Supabase project URL');
assert.match(app, /publishableKey=\{import\.meta\.env\.VITE_SUPABASE_PUBLISHABLE_KEY \|\| import\.meta\.env\.VITE_SUPABASE_ANON_KEY \|\| ''\}/, 'Integrated GameWave must use the canonical TIKORA public key');
assert.doesNotMatch(gameWaveFeature, /access_token|refresh_token|service_role/i, 'Profile bridge must not send authentication or privileged tokens');
assert.match(gameWaveFeature, /resolveGameWaveOrigin/, 'Integrated GameWave must support an environment-configured standalone origin');
assert.match(gameWaveFeature, /VITE_GAMEWAVE_URL/, 'GameWave iframe origin must be configurable at build time');
assert.match(gameWaveFeature, /GAMEWAVE_LOAD_TIMEOUT_MS/, 'The integrated iframe must not remain on an infinite loading screen');
assert.match(gameWaveFeature, /PROFILE_SYNC_TIMEOUT_MS/, 'Profile acknowledgement must have a bounded timeout');
assert.match(gameWaveFeature, /Retry profile sync/, 'The TIKORA profile bridge must support a manual retry');
assert.match(styles, /\.tikora-gamewave-feature\{position:relative;display:flex/);
assert.match(styles, /\.tikora-gamewave-feature iframe\{display:block;flex:1 1 auto;width:100%/);


assert.match(app, /import \{[^}]*\bGameWaveDock\b[^}]*\} from '\.\/modules\/live'/, 'GameWave dock must be imported through the LIVE feature boundary')
assert.match(liveModule, /export \{ default as GameWaveDock \} from '\.\.\/\.\.\/GameWaveDock'/, 'The LIVE feature boundary must expose the existing GameWave dock implementation')
assert.match(app, /activeRoom\.mode === 'Mobile gaming' && activeRoom\.canPublish/, 'GameWave must be scoped to authorized gaming publishers')
assert.match(app, /onToggleShare=\{\(\) => void toggleLiveScreenShare\(\)\}/, 'GameWave screen sharing must use the existing LiveKit screen-share path')
assert.match(app, /startTikoraScreenShare\(liveKitRoom, \(\) => setScreenShareActive\(false\), activeRoom\.roomName\)/, 'GameWave must pass the canonical active LIVE room name to native capture')
assert.match(app, /Android game\/system audio capture is not included yet/, 'Android video-only limitation must be disclosed in the UI')
assert.match(app, /gameWaveLayoutPreset === 'Immersive' \? 'Full Screen'/, 'Immersive preset must apply the full-screen guest stage')
assert.match(app, /gameWaveLayoutPreset === 'Picture-in-picture' \? 'Fluid Panel'/, 'Picture-in-picture preset must apply the fluid panel stage')
assert.match(app, /gameWaveLayoutPreset === 'Broadcast' \? 'Spotlight'/, 'Broadcast preset must apply the spotlight stage')
assert.match(app, /gameWaveLayoutPreset === 'Multiplayer' \? 'Fixed Grid'/, 'Multiplayer preset must apply the fixed-grid stage')
assert.match(app, /seatCapacity=\{guestSeatCapacityForLayout\(activeRoom\.mode === 'Mobile gaming' \? gameWaveStageLayout : layout, guestLayoutSettings, multiGuestLimit\)\}/, 'Guest-seat capacity must use the same active stage layout rendered by the room')
assert.match(app, /onLayoutPresetChange=\{setGameWaveLayoutPreset\}/, 'GameWave layout selection must be wired into the stage state')
assert.match(app, /if \(activeRoom\.mode === 'Mobile gaming'\) setGameWaveLayoutPreset\('Custom'\)/, 'Opening the guest layout editor must switch GameWave to Custom')
assert.match(dock, /layoutPreset: string/, 'GameWave dock must receive the persisted layout preset from the app')
assert.match(dock, /onPointerDown/, 'GameWave dock must support pointer-based repositioning')
assert.match(dock, /setPointerCapture/, 'GameWave dock drag must retain pointer input during movement')
assert.match(dock, /tikora\.gamewave\.dock-coordinates\.v1/, 'Custom dock coordinates must persist on this device')
assert.match(dock, /onKeyDown/, 'GameWave dock must support keyboard repositioning')
assert.match(dock, /ArrowLeft.*ArrowRight.*ArrowUp.*ArrowDown/, 'Keyboard repositioning must support all four directions')
assert.match(styles, /\.gamewave-dock-head\{cursor:grab;touch-action:none;user-select:none\}/, 'Dock header must expose a touch-safe drag handle')

assert.match(dock, /props\.onLayoutPresetChange\(option\)/, 'GameWave preset buttons must apply the selected preset')
assert.match(stage, /gameWaveLayoutPreset !== 'Immersive'/, 'Immersive mode must suppress the camera PIP overlay')
assert.match(app, /onToggleMicrophone=\{\(\) => void toggleLiveMicrophone\(\)\}/, 'GameWave microphone must use the existing LIVE microphone path')
const microphoneToggle = app.slice(app.indexOf('async function toggleLiveMicrophone'), app.indexOf('async function toggleLiveCamera'))
const screenShareToggle = app.slice(app.indexOf('async function toggleLiveScreenShare'), app.indexOf('async function inviteCreator'))
assert.match(screenShareToggle, /await stopTikoraScreenShare\(liveKitRoom\)[\s\S]*setScreenShareActive\(false\)/, 'GameWave must mark sharing stopped only after the provider confirms stop')
assert.match(screenShareToggle, /await startTikoraScreenShare\(liveKitRoom,[\s\S]*setScreenShareActive\(true\)/, 'GameWave must mark sharing active only after the provider confirms start')
assert.doesNotMatch(screenShareToggle, /catch \(error\) \{\s*setScreenShareActive\(false\)/, 'A failed stop must not falsely clear the confirmed screen-share state')
assert.match(microphoneToggle, /await liveKitRoom\.localParticipant\.setMicrophoneEnabled\(!nextMuted\)[\s\S]*setMuted\(nextMuted\)/, 'GameWave microphone UI state must update only after LiveKit confirms the requested state')
assert.doesNotMatch(microphoneToggle, /setMuted\(nextMuted\)[\s\S]*setMicrophoneEnabled/, 'A failed microphone operation must not leave an optimistic, incorrect dock state')
assert.match(app, /onToggleCamera=\{\(\) => void toggleLiveCamera\(\)\}/, 'GameWave camera must use the existing LIVE camera path')
assert.match(app, /!gameWaveChatVisible && activeRoom\.mode === 'Mobile gaming'/, 'Hiding gaming chat must expand the stage workspace')
assert.match(app, /gamewave-chat-hidden/, 'Gaming chat visibility must be wired to the chat panel')
assert.match(dock, /navigator\.getGamepads/, 'Controller monitoring must use the Gamepad API')
assert.match(dock, /gamepadconnected/, 'Controller connection events must be handled')
assert.match(dock, /tikora\.gamewave\.controller-monitoring\.v1/, 'Controller monitoring preference must persist')
assert.match(app, /useSavedState<string>\('tikora\.gamewave\.layout\.v1'/, 'Layout preference must persist in the app state that drives the stage')
assert.match(dock, /const layout = props\.layoutPreset/, 'GameWave dock must render the single persisted layout state owned by the room app')
assert.doesNotMatch(dock, /useSavedState[^\n]*tikora\.gamewave\.layout\.v1/, 'GameWave dock must not create a second conflicting layout preference')
assert.match(dock, /does not take over controls in other apps or games/, 'Controller capability limits must be explicit')
assert.match(styles, /\.gamewave-dock\{position:fixed/, 'The GameWave dock must overlay the room without changing gameplay layout dimensions')
assert.match(styles, /max-height:min\(72dvh,720px\);overflow-y:auto/, 'Expanded GameWave controls must remain bounded and scroll within the floating dock')
assert.match(styles, /\.room-workspace\.is-gamewave-chat-hidden\{grid-template-columns:minmax\(0,1fr\)\}/, 'Hidden chat must release the chat column')
assert.match(livekit, /getDisplayMedia/, 'Screen capture support must be feature-detected')
assert.match(livekit, /Track\.Source\.ScreenShare/, 'Account media-session resolution must prefer an active gameplay screen-share session')
assert.match(stage, /findTikoraLiveRemoteParticipant\(room, identity\)/, 'The local host stage must resolve a same-account native screen-share companion')
assert.match(stage, /companionScreenShare\?\.track \? companion : room\.localParticipant/, 'The host stage must prefer the native companion screen track when it is active')
assert.match(livekit, /findTikoraLiveRemoteParticipantBySource/, 'GameWave must resolve the camera track from the canonical account session')
assert.match(livekit, /!publication\.isMuted && publication\.source === source/, 'Media resolution must ignore muted companion video publications')
assert.match(stage, /findCameraTrack\(room, participant\.id, local\)/, 'GameWave stage must resolve the camera independently from the gameplay track')
assert.match(stage, /tikora-live-camera-pip/, 'GameWave stage must render a camera picture-in-picture when gameplay is shared')
assert.match(appStyles, /\.tikora-live-camera-pip/, 'GameWave camera picture-in-picture must have responsive stage styling')
assert.match(livekit, /Supabase roster remains the/, 'Companion media sessions must not replace the canonical Supabase participant roster')
assert.match(livekit, /isNativeGameWaveCaptureAvailable\(\)/, 'Android gameplay capture must be routed through the native platform adapter')
assert.match(livekitToken, /mediaSource\?: 'web' \| 'android_screen'/, 'LIVE token endpoint must explicitly type the native media source')
assert.match(livekitToken, /mediaSource === 'android_screen' && body\.canPublish !== true/, 'Native capture tokens must require a publisher request')
assert.match(livekitToken, /resolveGameWaveAccess\(\{ isHost, isCohost, isAcceptedGuest: isGuest \}\)/, 'Native capture must use the authenticated host/co-host/accepted-guest capability source')
assert.match(livekitToken, /if \(body\.canPublish === true && !gameWaveAccess\.canPublishLiveMedia\)/, 'Viewers and unauthorized participants must not receive native publisher tokens')
assert.match(livekitToken, /metadata: JSON\.stringify\(\{ role, userId: authData\.user\.id, connectionId, mediaSource \}\)/, 'Native media sessions must carry server-trusted canonical account metadata')
assert.match(livekitToken, /canPublishSources: \[TrackSource\.SCREEN_SHARE\]/, 'Native capture tokens must be restricted to screen-share video')
assert.match(livekitToken, /canPublishData: false,\s+canSubscribe: false/, 'Native capture tokens must not publish data or subscribe to room media')
assert.match(nativeBridge, /registerPlugin<GameWaveCapturePlugin>\('GameWaveCapture'\)/, 'Android native capture must use a typed Capacitor plugin bridge')
assert.match(nativeBridge, /Capacitor\.getPlatform\(\) === 'android'/, 'Native capture must be restricted to Android')
assert.match(livekit, /startNativeGameWaveCapture\(/, 'Android gameplay sharing must route through the native publisher')
assert.match(livekit, /stopNativeGameWaveCapture\(/, 'Android gameplay sharing must stop the native publisher')
assert.match(nativePlugin, /MediaProjectionManager/, 'Android capture must request operating-system MediaProjection consent')
assert.match(nativePlugin, /import androidx\.activity\.result\.ActivityResult/, 'Capacitor activity callbacks must use the AndroidX ActivityResult type')
assert.match(nativePlugin, /import io\.livekit\.android\.events\.collect/, 'Native room lifecycle must use the LiveKit event collection extension')
assert.match(livekitToken, /import \{ AccessToken, TrackSource \}/, 'Native screen-share permission must use the server SDK typed TrackSource enum')
assert.match(nativePlugin, /ScreenCaptureParams/, 'Android capture must use LiveKit ScreenCaptureParams')
assert.match(nativePlugin, /mediaSource", "android_screen"/, 'Android publisher must request the server-restricted screen media source')
assert.match(nativePlugin, /LiveKit\.create\(/, 'Android capture must use the official LiveKit Android SDK')
assert.match(nativePlugin, /ConnectOptions\(autoSubscribe = false\)/, 'Native companion must not subscribe to other LIVE tracks')
assert.match(nativePlugin, /setScreenShareEnabled\(true, params\)/, 'Android capture must publish through the existing LiveKit room name')
assert.match(nativePlugin, /RoomEvent\.Disconnected/, 'Native capture must stop when the existing LIVE room disconnects')
assert.match(nativePlugin, /val cleanup = scope\.launch[\s\S]*?cleanup\.invokeOnCompletion[\s\S]*?scope\.cancel\(\)/, 'Native teardown must finish unpublishing and releasing the LiveKit room before cancelling its coroutine scope')
assert.doesNotMatch(nativePlugin, /LIVEKIT_API_SECRET|LIVEKIT_API_KEY/, 'No LiveKit server secret may be embedded in the Android client')
assert.match(androidPreparation, /io\.livekit:livekit-android:2\.32\.0/, 'Android build must pin the verified LiveKit SDK version')
assert.match(androidPreparation, /https:\/\/jitpack\.io/, 'Android build must include the LiveKit SDK JitPack dependency repository')
assert.match(androidPreparation, /dependencyResolutionManagement/, 'Android dependency resolution must include JitPack at settings scope for the LiveKit transitive audio-switch dependency')
assert.match(androidPreparation, /RepositoriesMode\.PREFER_SETTINGS/, 'Android settings repositories must be authoritative for LiveKit dependencies')
assert.match(androidPreparation, /ScreenCaptureService/, 'Android build must declare the MediaProjection foreground service')
assert.match(androidPreparation, /registerPlugin\(GameWaveCapturePlugin\.class\)/, 'Generated Capacitor MainActivity must register GameWave capture')
assert.match(androidWorkflow, /src public scripts android-native docs\/ANDROID_RELEASE\.md/, 'Android source artifact must include the native GameWave plugin source')

console.log('GameWave contract checks passed.')

assert.match(livekitToken, /resolveGameWaveAccess/, 'GameWave roles must be resolved by the shared server-side capability policy')
assert.match(livekitToken, /gameWaveAccess\.canPublishLiveMedia/, 'Publisher tokens must be denied to viewers by the capability policy')
assert.match(livekitToken, /const role = gameWaveAccess\.role/, 'LiveKit metadata must use the authenticated server-derived GameWave role')
assert.match(gameWaveAccess, /canAssignControllers: role === 'host'/, 'Only the room host may assign controller ownership')
assert.match(gameWaveAccess, /canControlGame: canOperate/, 'Only the host and co-host may operate game controls')
