import type { Session } from '@supabase/supabase-js'

const STORAGE_KEY = 'tikora:account-session-vault:v1'

export type SavedTikoraAccount = {
  session: Session
  savedAt: string
}

type Vault = Record<string, SavedTikoraAccount>

function readVault(): Vault {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Vault
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeVault(vault: Vault): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(vault))
}

export function saveTikoraAccountSession(session: Session): void {
  const vault = readVault()
  vault[session.user.id] = { session, savedAt: new Date().toISOString() }
  try {
    writeVault(vault)
    window.localStorage.setItem('tikora:active-account-id', session.user.id)
  } catch { /* Supabase's own session remains authoritative if device storage is unavailable. */ }
}

export function getSavedTikoraAccounts(): SavedTikoraAccount[] {
  return Object.values(readVault()).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export function getSavedTikoraAccount(userId: string): SavedTikoraAccount | null {
  return readVault()[userId] ?? null
}

export function getActiveTikoraAccountId(): string | null {
  if (typeof window === 'undefined') return null
  try { return window.localStorage.getItem('tikora:active-account-id') } catch { return null }
}

export function removeSavedTikoraAccount(userId: string): void {
  const vault = readVault()
  delete vault[userId]
  try { writeVault(vault) } catch { /* Keep the active Supabase session untouched. */ }
  if (getActiveTikoraAccountId() === userId) {
    try { window.localStorage.removeItem('tikora:active-account-id') } catch { /* Storage may be unavailable. */ }
  }
}
