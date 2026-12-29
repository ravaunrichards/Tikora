import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
const projectRef = (() => { try { return new URL(url || '').hostname.split('.')[0] || 'tikora' } catch { return 'tikora' } })()
const registryKey = 'tikora:managed-accounts:v1'
const activeAccountKey = 'tikora:active-account:v1'
const accountStorageKey = (userId: string) => `sb-${projectRef}-auth-account-${userId}`
const legacyStorageKey = `sb-${projectRef}-auth-token`
const authListeners = new Set<(event: any, session: Session | null) => void>()

export type ManagedTikoraAccount = {
  userId: string; email: string; displayName: string; username: string; avatarUrl: string
  label: string; addedAt: string; lastUsedAt: string; signedIn: boolean; active: boolean
}
type StoredAccount = Omit<ManagedTikoraAccount, 'signedIn' | 'active'>
type Client = SupabaseClient<Database>

function storage(): Storage | null { try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null } }
function clearLocalAuthStorage(storageKey: string) {
  try { storage()?.removeItem(storageKey) } catch { /* Storage may be unavailable. */ }
}
function readRegistry(): StoredAccount[] {
  try { const raw = storage()?.getItem(registryKey); const value = raw ? JSON.parse(raw) : []; return Array.isArray(value) ? value.filter((item) => item && typeof item.userId === 'string') : [] } catch { return [] }
}
function writeRegistry(accounts: StoredAccount[]) { try { storage()?.setItem(registryKey, JSON.stringify(accounts)) } catch { /* Storage may be disabled or full. */ } }
function readActiveId() { try { return storage()?.getItem(activeAccountKey) || null } catch { return null } }
function writeActiveId(userId: string | null) { try { if (userId) storage()?.setItem(activeAccountKey, userId); else storage()?.removeItem(activeAccountKey) } catch { /* In-memory selection still works for this run. */ } }
function emitAccountChanged(userId: string | null) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('tikora:account-changed', { detail: { userId } }))
  window.dispatchEvent(new Event('tikora:account-registry-changed'))
}
function publishAuth(event: any, session: Session | null) { for (const listener of authListeners) listener(event, session) }
function saveAccount(session: Session) {
  const accounts = readRegistry()
  const previous = accounts.find((item) => item.userId === session.user.id)
  const metadata = session.user.user_metadata ?? {}
  const email = session.user.email ?? previous?.email ?? ''
  const displayName = String(metadata.display_name ?? metadata.full_name ?? previous?.displayName ?? email.split('@')[0] ?? 'Tikora user')
  const next: StoredAccount = {
    userId: session.user.id, email, displayName,
    username: String(metadata.username ?? previous?.username ?? ''),
    avatarUrl: String(metadata.avatar_url ?? metadata.picture ?? previous?.avatarUrl ?? ''),
    label: previous?.label || displayName || email,
    addedAt: previous?.addedAt || new Date().toISOString(),
    lastUsedAt: new Date().toISOString(),
  }
  writeRegistry([next, ...accounts.filter((item) => item.userId !== next.userId)])
}

// The legacy client only handles old-session migration and password-recovery callbacks.
// It must not refresh a token after that same session has moved to an account-scoped client.
const legacyClient: Client | null = url && publicKey
  ? createClient<Database>(url, publicKey, { auth: { autoRefreshToken: false } })
  : null
let passwordRecoveryUserId: string | null = null
export function hasPendingTikoraPasswordRecovery(): boolean {
  return Boolean(passwordRecoveryUserId)
}

// The default legacy client is the callback target for Supabase recovery links.
// Forward only a UI event here; never call async Supabase methods inside this
// auth callback because the Auth client holds an internal initialization lock.
if (legacyClient) {
  legacyClient.auth.onAuthStateChange((event, session) => {
    if (event !== 'PASSWORD_RECOVERY' || !session) return
    passwordRecoveryUserId = session.user.id
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('tikora:password-recovery'))
  })
}
let activeClient: Client | null = legacyClient
let activeUserId: string | null = null
const clients = new Map<string, Client>()
let initialization: Promise<void> | null = null

function requireClient(): Client {
  if (!legacyClient || !url || !publicKey) throw new Error('Supabase is not configured for this Tikora deployment.')
  return activeClient ?? legacyClient
}
function accountClient(userId: string): Client {
  const existing = clients.get(userId)
  if (existing) return existing
  if (!url || !publicKey) throw new Error('Supabase is not configured for this Tikora deployment.')
  const client = createClient<Database>(url, publicKey, {
    auth: { storageKey: accountStorageKey(userId), persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  clients.set(userId, client)
  client.auth.onAuthStateChange((event, session) => {
    if (session) saveAccount(session)
    if (client === activeClient) publishAuth(event, session)
  })
  return client
}
async function activateClient(userId: string | null, event: 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT' = 'SIGNED_IN') {
  activeClient = userId ? accountClient(userId) : legacyClient
  activeUserId = userId
  writeActiveId(userId)
  emitAccountChanged(userId)
  const result = activeClient ? await activeClient.auth.getSession() : null
  publishAuth(event, result?.data.session ?? null)
}
async function initializeAccounts() {
  if (!legacyClient) return
  // Migrate the existing single-account session into its own storage slot first.
  const legacy = await legacyClient.auth.getSession()
  if (legacy.data.session) {
    const session = legacy.data.session
    const scoped = accountClient(session.user.id)
    const migrated = await scoped.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
    if (!migrated.error && migrated.data.session) {
      saveAccount(migrated.data.session)
      activeClient = scoped
      activeUserId = session.user.id
      writeActiveId(activeUserId)
      await legacyClient.auth.stopAutoRefresh()
      clearLocalAuthStorage(legacyStorageKey)
      publishAuth('INITIAL_SESSION', migrated.data.session)
      return
    }
    // Keep the legacy session usable if moving it fails.
    activeClient = legacyClient
    activeUserId = null
    return
  }
  const available: Array<{ userId: string; session: Session }> = []
  for (const item of readRegistry()) {
    const result = await accountClient(item.userId).auth.getSession()
    if (result.data.session) available.push({ userId: item.userId, session: result.data.session })
  }
  const selected = available.find((item) => item.userId === readActiveId()) ?? available[0]
  if (selected) {
    activeClient = accountClient(selected.userId)
    activeUserId = selected.userId
    writeActiveId(selected.userId)
    publishAuth('INITIAL_SESSION', selected.session)
  } else {
    activeClient = legacyClient
    activeUserId = null
    publishAuth('INITIAL_SESSION', null)
  }
}
function ensureInitialized() {
  if (!initialization) initialization = initializeAccounts().catch((error) => { initialization = null; throw error })
  return initialization
}
async function activateFallback(excludedUserId?: string) {
  for (const item of readRegistry().filter((account) => account.userId !== excludedUserId)) {
    const client = accountClient(item.userId)
    const result = await client.auth.getSession()
    if (result.data.session) { await activateClient(item.userId, 'SIGNED_IN'); return }
  }
  activeClient = legacyClient
  activeUserId = null
  writeActiveId(null)
  emitAccountChanged(null)
  publishAuth('SIGNED_OUT', null)
}
function subscribeToActiveAuth(callback: (event: any, session: Session | null) => void) {
  authListeners.add(callback)
  void ensureInitialized().then(async () => {
    if (!authListeners.has(callback)) return
    const result = await requireClient().auth.getSession()
    if (authListeners.has(callback)) callback('INITIAL_SESSION', result.data.session)
  }).catch(() => { if (authListeners.has(callback)) callback('INITIAL_SESSION', null) })
  return { data: { subscription: { unsubscribe() { authListeners.delete(callback) } } } }
}
const authFacade = legacyClient ? new Proxy(legacyClient.auth as object, {
  get(_target, property) {
    if (property === 'onAuthStateChange') return subscribeToActiveAuth
    if (property === 'getSession') return async (...args: any[]) => {
      await ensureInitialized()
      const auth = requireClient().auth
      return (auth.getSession as (...values: any[]) => any).apply(auth, args)
    }
    if (property === 'signOut') return async (...args: any[]) => {
      await ensureInitialized()
      const signedOutUserId = activeUserId
      const auth = requireClient().auth
      const options = args[0] && typeof args[0] === 'object' ? args[0] : {}
      // Make local-only sign-out the safe default for every TIKORA feature.
      // Callers can still explicitly request a broader scope when necessary.
      const result = await (auth.signOut as (...values: any[]) => any).call(auth, {
        ...options,
        scope: options.scope ?? 'local',
      })
      if (!result.error && signedOutUserId && signedOutUserId === activeUserId) await activateFallback(signedOutUserId)
      return result
    }
    const auth = requireClient().auth as any
    const value = auth[property as keyof typeof auth]
    return typeof value === 'function' ? value.bind(auth) : value
  },
}) : null

export const supabase: Client | null = legacyClient ? new Proxy(legacyClient, {
  get(_target, property) {
    if (property === 'auth') return authFacade
    const client = requireClient() as any
    const value = client[property as keyof Client]
    return typeof value === 'function' ? value.bind(client) : value
  },
}) : null
export const isSupabaseConfigured = Boolean(supabase)

async function acceptSession(session: Session): Promise<Session> {
  const scoped = accountClient(session.user.id)
  const result = await scoped.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
  if (result.error || !result.data.session) throw result.error ?? new Error('Tikora could not establish the account session.')
  saveAccount(result.data.session)
  await activateClient(session.user.id, 'SIGNED_IN')
  return result.data.session
}
/**
 * Completes a Supabase recovery link against the same Tikora account and then
 * moves that recovery session into its normal account-scoped storage slot.
 */
export async function completeTikoraPasswordRecovery(password: string): Promise<void> {
  await ensureInitialized()
  if (!legacyClient) throw new Error('Supabase Auth is not configured for this Tikora deployment.')
  if (password.length < 8) throw new Error('Use at least 8 characters for your new password.')

  const userId = passwordRecoveryUserId
  if (!userId) throw new Error('Open the latest password-reset link from your email before choosing a new password.')

  const legacyResult = await legacyClient.auth.getSession()
  let recoverySession = legacyResult.data.session?.user.id === userId
    ? legacyResult.data.session
    : null

  if (!recoverySession) {
    const activeResult = await requireClient().auth.getSession()
    if (activeResult.data.session?.user.id === userId) recoverySession = activeResult.data.session
  }
  if (!recoverySession) throw new Error('Tikora could not verify this password-reset link. Request a new link and open it on this device.')

  const scoped = accountClient(userId)
  const installed = await scoped.auth.setSession({
    access_token: recoverySession.access_token,
    refresh_token: recoverySession.refresh_token,
  })
  if (installed.error || !installed.data.session) {
    throw installed.error ?? new Error('Tikora could not restore the account session from this recovery link.')
  }

  const updated = await scoped.auth.updateUser({ password })
  if (updated.error) throw updated.error

  const current = await scoped.auth.getSession()
  const session = current.data.session ?? installed.data.session
  saveAccount(session)
  await activateClient(userId, 'SIGNED_IN')

  if (legacyResult.data.session?.user.id === userId) {
    // This refresh token now belongs to the account-scoped client. Clear only
    // the legacy local copy; calling signOut here would revoke the live session.
    await legacyClient.auth.stopAutoRefresh()
    clearLocalAuthStorage(legacyStorageKey)
  }
  passwordRecoveryUserId = null
}

function temporaryClient() {
  if (!url || !publicKey) throw new Error('Supabase is not configured for this Tikora deployment.')
  const storageKey = `tikora-auth-pending-${Date.now()}-${Math.random().toString(36).slice(2)}`
  return { storageKey, client: createClient<Database>(url, publicKey, { auth: { storageKey, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } }) }
}
export async function signInToTikoraAccount(email: string, password: string): Promise<Session> {
  await ensureInitialized()
  const pending = temporaryClient()
  try {
    const result = await pending.client.auth.signInWithPassword({ email: email.trim(), password })
    if (result.error) throw result.error
    if (!result.data.session) throw new Error('Tikora did not return an authenticated session for this account.')
    return await acceptSession(result.data.session)
  } finally {
    // The same refresh token is now installed in the persistent account client.
    // Remove only this temporary storage copy; never revoke the transferred token.
    clearLocalAuthStorage(pending.storageKey)
  }
}
export async function signUpTikoraAccount(input: { email: string; password: string; displayName: string; username: string; dateOfBirth: string; promoteReferralCode?: string }): Promise<Session | null> {
  await ensureInitialized()
  const pending = temporaryClient()
  try {
    const result = await pending.client.auth.signUp({
      email: input.email.trim(), password: input.password,
      options: { data: { display_name: input.displayName.trim(), username: input.username.trim(), date_of_birth: input.dateOfBirth, promote_referral_code: input.promoteReferralCode?.trim().toUpperCase() || undefined } },
    })
    if (result.error) throw result.error
    return result.data.session ? await acceptSession(result.data.session) : null
  } finally {
    // The same refresh token is now installed in the persistent account client.
    // Remove only this temporary storage copy; never revoke the transferred token.
    clearLocalAuthStorage(pending.storageKey)
  }
}
export async function activateTikoraAccount(userId: string): Promise<Session> {
  await ensureInitialized()
  const result = await accountClient(userId).auth.getSession()
  if (!result.data.session) throw new Error('This account is no longer signed in on this device. Sign in to add it again.')
  await activateClient(userId, 'SIGNED_IN')
  return result.data.session
}
export async function listTikoraAccounts(): Promise<ManagedTikoraAccount[]> {
  await ensureInitialized()
  const output: ManagedTikoraAccount[] = []
  for (const item of readRegistry()) {
    const result = await accountClient(item.userId).auth.getSession()
    const session = result.data.session
    const metadata = session?.user.user_metadata ?? {}
    const account = session ? {
      ...item,
      email: session.user.email ?? item.email,
      displayName: String(metadata.display_name ?? metadata.full_name ?? item.displayName),
      username: String(metadata.username ?? item.username),
      avatarUrl: String(metadata.avatar_url ?? metadata.picture ?? item.avatarUrl),
    } : item
    if (session) writeRegistry([account, ...readRegistry().filter((entry) => entry.userId !== item.userId)])
    output.push({ ...account, signedIn: Boolean(session), active: item.userId === activeUserId && Boolean(session) })
  }
  return output.sort((a, b) => Number(b.active) - Number(a.active) || Date.parse(b.lastUsedAt) - Date.parse(a.lastUsedAt))
}
export async function signOutTikoraAccount(userId: string): Promise<void> {
  await ensureInitialized()
  const result = await accountClient(userId).auth.signOut({ scope: 'local' })
  if (result.error) throw result.error
  if (activeUserId === userId) await activateFallback(userId)
  else if (typeof window !== 'undefined') window.dispatchEvent(new Event('tikora:account-registry-changed'))
}
export async function removeTikoraAccountFromDevice(userId: string): Promise<void> {
  await ensureInitialized()
  const client = accountClient(userId)
  const result = await client.auth.signOut({ scope: 'local' })
  if (result.error) throw result.error
  try { storage()?.removeItem(accountStorageKey(userId)) } catch { /* Supabase normally clears this key itself. */ }
  clients.delete(userId)
  writeRegistry(readRegistry().filter((item) => item.userId !== userId))
  if (activeUserId === userId) await activateFallback(userId)
  else if (typeof window !== 'undefined') window.dispatchEvent(new Event('tikora:account-registry-changed'))
}
export async function renameTikoraAccount(userId: string, label: string): Promise<void> {
  await ensureInitialized()
  const normalized = label.trim().slice(0, 40)
  if (!normalized) throw new Error('Enter an account label before saving.')
  const accounts = readRegistry()
  if (!accounts.some((item) => item.userId === userId)) throw new Error('This account is no longer in your account switcher.')
  writeRegistry(accounts.map((item) => item.userId === userId ? { ...item, label: normalized } : item))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('tikora:account-registry-changed'))
}
