import { createHash } from 'node:crypto'

const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'TIKORA_AUDIO_TEST_ACCESS_TOKEN', 'TIKORA_AUDIO_TEST_ASSET_ID']
const missing = required.filter(key => !process.env[key])
if (missing.length) {
  console.error(`Audio integration test not run. Missing environment: ${missing.join(', ')}`)
  process.exit(2)
}

const baseUrl = process.env.SUPABASE_URL.replace(/\/$/, '')
const anonKey = process.env.SUPABASE_ANON_KEY
const token = process.env.TIKORA_AUDIO_TEST_ACCESS_TOKEN
const assetId = process.env.TIKORA_AUDIO_TEST_ASSET_ID
const headers = {
  apikey: anonKey,
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
}

async function invoke(name, body) {
  const response = await fetch(`${baseUrl}/functions/v1/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`${name} returned HTTP ${response.status}: ${payload.error ?? 'unknown error'}`)
  if (payload.error) throw new Error(`${name}: ${payload.error}`)
  return payload
}

async function main() {
  const authResponse = await fetch(`${baseUrl}/auth/v1/user`, { headers })
  if (!authResponse.ok) throw new Error(`Supabase authentication failed: HTTP ${authResponse.status}`)
  const user = await authResponse.json()
  if (!user?.id) throw new Error('Supabase returned no authenticated user ID.')
  console.log('PASS authenticated Supabase session')

  const catalogue = await invoke('audio-catalog-api', { action: 'categories' })
  if (!Array.isArray(catalogue.categories)) throw new Error('Category response contract is invalid.')
  console.log(`PASS catalogue API returned ${catalogue.categories.length} categories`)

  const preferences = await invoke('audio-catalog-api', { action: 'preferences_get' })
  if (!Array.isArray(preferences.preferences)) throw new Error('Preference response contract is invalid.')
  console.log('PASS authenticated preference API')

  const metadata = await invoke('audio-catalog-api', { action: 'metadata', assetId })
  if (!metadata.available || metadata.asset?.id !== assetId || !metadata.version?.sha256) {
    throw new Error('The supplied asset is not available with verified version metadata.')
  }
  if (!Number.isSafeInteger(metadata.version.file_size_bytes) || metadata.version.file_size_bytes <= 0 ||
      metadata.version.file_size_bytes > 25 * 1024 * 1024) {
    throw new Error('The asset size is missing or outside the supported 25 MB test limit.')
  }
  console.log('PASS asset metadata and verified licence gate')

  const access = await invoke('audio-asset-access', { assetId, action: 'preview', expiresIn: 120 })
  if (access.assetId !== assetId || !access.url || !/^https:\/\//i.test(access.url)) {
    throw new Error('Secure audio access response contract is invalid.')
  }
  console.log('PASS authenticated private-storage signed URL issuance')

  const audioResponse = await fetch(access.url)
  if (!audioResponse.ok) throw new Error(`Signed audio fetch returned HTTP ${audioResponse.status}`)
  const bytes = new Uint8Array(await audioResponse.arrayBuffer())
  if (bytes.byteLength !== metadata.version.file_size_bytes) {
    throw new Error(`Stored byte count mismatch: expected ${metadata.version.file_size_bytes}, received ${bytes.byteLength}`)
  }
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest.toLowerCase() !== String(metadata.version.sha256).toLowerCase()) {
    throw new Error('Stored recording SHA-256 does not match the verified catalogue version.')
  }
  const contentType = audioResponse.headers.get('content-type') ?? ''
  if (!contentType.startsWith('audio/') && contentType !== 'application/octet-stream') {
    throw new Error(`Unexpected stored audio content type: ${contentType || '(missing)'}`)
  }
  console.log(`PASS actual stored recording fetched: ${bytes.byteLength} bytes; SHA-256 matches`)
  console.log('PASS Phase 12 authenticated frontend-to-function-to-database-to-private-storage path')
}

main().catch(error => {
  console.error('FAIL audio integration:', error instanceof Error ? error.message : error)
  process.exitCode = 1
})
