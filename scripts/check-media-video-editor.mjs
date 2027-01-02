import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const editor = await readFile('src/MediaVideoEditor.tsx', 'utf8')
const photoEditor = await readFile('src/MediaPhotoEditor.tsx', 'utf8')
const studio = await readFile('src/MediaPublishingStudio.tsx', 'utf8')
const styles = await readFile('src/media-publishing.css', 'utf8')
const musicPicker = await readFile('src/LicensedMusicPicker.tsx', 'utf8')
const apiClient = await readFile('src/lib/api.ts', 'utf8')
const app = await readFile('src/App.tsx', 'utf8')

for (const snippet of [
  'navigator.mediaDevices?.getUserMedia',
  'new MediaRecorder(stream',
  'startVoiceoverRecording()',
  'createMediaStreamDestination()',
  'createMediaElementSource(voiceoverAudio)',
  'audioDestination.stream.getAudioTracks()',
  "option value=\"cinematic\"",
  'cameraChunksRef.current.push(event.data)',
  'onExport(new File([blob]',
  'trimStart',
  'trimEnd',
  'video.currentTime = from',
  'canvas.captureStream(30)',
  'context.drawImage(video, sx, sy, sw, sh, destinationX, destinationY, destinationWidth, destinationHeight)',
  "type Transition = 'none' | 'zoom' | 'slide' | 'wipe'",
  "const [transition, setTransition] = useState<Transition>('none')",
  "transition === 'zoom'",
  "transition === 'slide'",
  'destinationX = width * 0.12 * (fadeOut - fadeIn)',
  "transition === 'wipe'",
  'const revealWidth = Math.max(1, width * transitionProgress)',
  'Clip transition',
  'Zoom in / out',
  'Slide through',
  'Center wipe',
  'context.filter = LOOKS[look]',
  "portrait: 9 / 16",
  'Fade in / fade out transitions',
  'recorder.start(500)',
  'new File([blob], sourceFile.name',
  'sourceStream?.getAudioTracks()',
  'outputStream?.getTracks().forEach((track) => track.stop())',
]) assert.ok(editor.includes(snippet), 'Video recording/editing export is missing: ' + snippet)

assert.ok(studio.includes("import MediaVideoEditor from './MediaVideoEditor'"))
assert.ok(studio.includes("import MediaPhotoEditor from './MediaPhotoEditor'"))
for (const snippet of ['canvas.toBlob', 'context.drawImage(image', 'image/jpeg', 'portrait: 4 / 5', 'Animated GIFs are kept original']) assert.ok(photoEditor.includes(snippet), 'Photo editor is missing: ' + snippet)
assert.ok(studio.includes("import LicensedMusicPicker from './LicensedMusicPicker'"))
assert.ok(studio.includes('licensed_music_track_ids'))
assert.ok(studio.includes("copy(soundtrackPath, destination)"), 'Draft soundtracks must move into the published storage namespace.')
assert.ok(musicPicker.includes('/v1/media/music/search'))
assert.ok(musicPicker.includes('/v1/media/music/tracks/'))
assert.ok(apiClient.includes('export async function tikoraApiBlob'))
assert.ok(studio.includes('<MediaVideoEditor sourceFile='))
assert.ok(app.includes('<MediaVideoEditor sourceFile={selectedMediaFile}'), 'Creator Studio must connect the selected video file to the real video editor.')
assert.ok(app.includes('<MediaPhotoEditor files={selectedPhotoFiles}'), 'Creator Studio must connect selected images to the real photo editor.')
assert.ok(app.includes('Edits stay on this device until you upload the selected file to private Tikora storage.'), 'Creator Studio must distinguish local editing from completed upload.')
assert.ok(app.includes('setSelectedMediaFile(chosen)'), 'The device media picker must retain the actual File for editing and upload.')
assert.ok(app.includes('setProfileEditOpen(true)'), 'A selected creator avatar must open the real profile-save workflow.')
assert.ok(app.includes('Choose a profile photo smaller than 2.5 MB.'), 'Creator Studio avatar selection must enforce the same upload limit as the profile editor.')
assert.ok(app.includes('Save as profile photo'), 'Creator Studio avatar selection must expose the real profile-save action.')
assert.ok(!app.includes('Video edit export not connected'), 'Creator Studio must not advertise a disabled fake video-export control.')
assert.ok(!app.includes("notify(tool + ' opened in the editor')"), 'Creator Studio shortcuts must not report success without opening a real editor.')
assert.ok(!app.includes('opened in preview'), 'Livo shortcuts must not simulate AI tool execution.')
assert.ok(!app.includes('Review highlight settings'), 'An unconfigured highlight pipeline must not expose a fake settings action.')
assert.ok(app.includes('Open media editor'), 'The Clips surface must route users to the actual local media editor.')
assert.ok(app.includes('Direct clipping from saved LIVE replays is not configured yet.'), 'The Clips surface must disclose that replay clipping is not yet connected.')
assert.ok(!app.includes('<option>Island mood</option>'), 'Soundtrack choices must come from the connected licensed music picker, not fabricated presets.')
assert.ok(studio.includes('setFiles([file])'), 'Edited or recorded output must be selected for publishing.')
for (const snippet of ['.media-video-editor {', '.media-video-editor-camera video', '.media-video-editor-controls', '@media(max-width:680px)']) {
  assert.ok(styles.includes(snippet), 'Missing responsive editor styling: ' + snippet)
}
console.log('Tikora creator camera recording, trim/crop/filter/transition export and publish handoff checks passed.')
