import { readFileSync } from 'node:fs'

const source = readFileSync('src/App.tsx', 'utf8')
const checks = [
  ['microphone capture', /(?=[\s\S]*navigator\.mediaDevices\?\.getUserMedia)(?=[\s\S]*navigator\.mediaDevices\.getUserMedia\(\{ audio: true \}\))/],
  ['MediaRecorder integration', /new MediaRecorder\(stream/],
  ['MediaRecorder MIME normalization', /blob\.type\.split\(';'\)/],
  ['private comment media upload', /uploadTikoraDataUrl\(supabase, session\.user\.id, 'comments', dataUrl\)/],
  ['persistent comment insert', /from\('comments'\)\.insert\([\s\S]*?media_path: mediaPath/],
  ['signed audio playback URL', /getTikoraSignedMediaUrl\(supabase, mediaPath\)/],
  ['audio player rendering', /<audio className="comment-audio-player" controls/],
  ['upload size limit', /blob\.size > 10 \* 1024 \* 1024/],
  ['failed upload cleanup', /storage\.from\('tikora-media'\)\.remove\(\[mediaPath\]\)/],
  ['recording control wiring', /onClick=\{\(\) => void toggleVoiceCommentRecording\(\)\}/],
]

const failures = checks.filter(([, pattern]) => !pattern.test(source))
for (const [label] of checks) {
  console.log(`${failures.some(([failed]) => failed === label) ? 'FAIL' : 'PASS'} ${label}`)
}
if (failures.length) process.exitCode = 1
