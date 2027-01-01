import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const read = path => readFileSync(join(root, path), 'utf8')
const app = read('src/App.tsx')
const workspaceAdapters = read('src/modules/external-workspaces/index.ts')
const packageJson = JSON.parse(read('package.json'))
const modules = ['modules/Tikora_Studio/src/TikoraStudioFeature.tsx', 'modules/Tikora_Studio/src/tikora-studio.css', 'modules/Tikora_Studio/src/midi-engine.ts', 'modules/Tikora_Studio/src/course-catalog.ts', 'modules/Tikora_Studio/src/project-archive.ts', 'modules/Tikora_Studio/src/StudioRoomViewer.tsx']
for (const path of modules) {
  if (!existsSync(join(root, path))) throw new Error('TIKORA Studio submodule file is missing: ' + path)
}
const required = [
  "loadTikoraStudio",
  "const TikoraStudioFeature = lazy(loadTikoraStudio)",
  "id: 'music-studio'",
  "title: 'Music & DJ'",
  "screenIds: ['music-studio', 'mixwave', 'media-player']",
  "screen === 'music-studio'",
  "renderFeatureSignInRequired('TIKORA Studio')",
]
for (const value of required) if (!app.includes(value)) throw new Error('TIKORA Studio navigation or route integration is missing: ' + value)
if (!workspaceAdapters.includes("export const loadTikoraStudio = () => import('../../../modules/Tikora_Studio/src/TikoraStudioFeature')")) throw new Error('TIKORA Studio lazy adapter must resolve to the canonical Studio submodule entrypoint.')
if (!packageJson.scripts.prebuild.includes('modules/Tikora_Studio')) throw new Error('TIKORA Studio submodule is not initialized by prebuild.')
if (!read('.gitmodules').includes('path = modules/Tikora_Studio')) throw new Error('TIKORA Studio submodule is not registered.')
const feature = read('modules/Tikora_Studio/src/TikoraStudioFeature.tsx')
for (const value of ['OfflineAudioContext', 'MediaRecorder', 'createStereoPanner', 'createDynamicsCompressor', 'sourceBlob', 'openStudioDatabase', 'audio/wav', 'video/webm', 'AudioLibraryComponent', 'ArtworkEditorComponent', 'VideoEditorComponent', 'midiNotes', 'STUDIO_PITCHES', 'exportStudioMidi', 'importStudioMidi', 'scheduleStudioNote', 'Import MIDI', 'toggleMidiStep', 'MIDI PIANO ROLL & STEP SEQUENCER', 'Export MIDI', 'Import MIDI', 'STUDIO_COURSES', 'selectedLesson', 'Mark lesson complete', 'exportProjectBundle', 'importProjectBundle', 'connectMasterEffects', 'masterReverb', 'masterDelay', 'workspace === \'lyrics\'', 'Songwriting & Lyrics', 'lyrics', 'Export lyrics TXT', 'createStudioZip', 'Export structured ZIP', 'Add song soundtrack', 'musicFile={videoMusicFile}', 'videoSourcePath', 'artworkPaths', 'Video/Source/', 'Video/Soundtrack/', 'Artwork/Source/', 'wavBitDepth', 'exportSampleRate', '32-bit float', '24-bit PCM', 'trimStart', 'trimEnd', 'fadeIn', 'fadeOut', 'applyClipEnvelope', 'createMixdownFile', 'Use current Studio mix', '3D Studio Room', 'StudioRoomViewer']) {
  if (!feature.includes(value)) throw new Error('Expected Studio capability implementation is missing: ' + value)
}
const roomViewer = read('modules/Tikora_Studio/src/StudioRoomViewer.tsx')
for (const value of ['model-viewer', 'tikora-studio-room.glb', 'tikora-studio-room-preview.png', 'camera-controls', 'auto-rotate']) {
  if (!roomViewer.includes(value)) throw new Error('TIKORA Studio 3D room viewer capability is missing: ' + value)
}
console.log('TIKORA Studio integration structure checks passed.')
