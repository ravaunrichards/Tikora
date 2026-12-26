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
  writeVault(vault)
  window.localStorage.setItem('tikora:active-account-id', session.user.id)
}

export function getSavedTikoraAccounts(): SavedTikoraAccount[] {
  return Object.values(readVault()).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export function getSavedTikoraAccount(userId: string): SavedTikoraAccount | null {
  return readVault()[userId] ?? null
}

export function getActiveTikoraAccountId(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem('tikora:active-account-id')
}

export function removeSavedTikoraAccount(userId: string): void {
  const vault = readVault()
  delete vault[userId]
  writeVault(vault)
  if (getActiveTikoraAccountId() === userId) {
    window.localStorage.removeItem('tikora:active-account-id')
  }
}
