import type { Player } from './types'

const SESSION_KEY = 'my_farm_api_session'

type ApiSession = { telegramId: number; token: string; expiresAt: number }

export function loadApiSession(telegramId: number): ApiSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as ApiSession
    if (session.telegramId !== telegramId || session.expiresAt <= Date.now()) {
      sessionStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    sessionStorage.removeItem(SESSION_KEY)
    return null
  }
}

export function saveApiSession(session: ApiSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearApiSession(): void {
  sessionStorage.removeItem(SESSION_KEY)
}

function getSaveKey(telegramId: number): string {
  return `my_farm_dev_save_${telegramId}`
}

export function saveToLocal(player: Player): void {
  try {
    localStorage.setItem(getSaveKey(player.telegramId), JSON.stringify(player))
  } catch {
    console.warn('Failed to save local development game')
  }
}

export function loadFromLocal(telegramId: number): Player | null {
  try {
    const data = localStorage.getItem(getSaveKey(telegramId))
    if (!data) return null
    const player = JSON.parse(data) as Player
    return player.telegramId === telegramId ? player : null
  } catch {
    console.warn('Failed to load local development game')
    return null
  }
}
