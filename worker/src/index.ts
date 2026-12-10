import { GAME_CONFIG, getCrop } from '../../src/game/config'
import type { Player, Plot } from '../../src/game/types'

interface Env {
  DB: D1Database
  BOT_TOKEN: string
  ALLOWED_ORIGIN?: string
  WEB_APP_URL?: string
  WEBHOOK_SECRET?: string
}

interface TelegramUser {
  id: number
  first_name?: string
  username?: string
}

const DEFAULT_ORIGIN = 'https://sevadaivanian.github.io'
const MAX_INIT_DATA_AGE_SECONDS = 60 * 60 * 24
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000
const PLOT_POSITIONS = [
  { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 },
  { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 },
]

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin')
  const allowed = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN
  return {
    'Access-Control-Allow-Origin': origin === allowed ? allowed : 'null',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Telegram-Init-Data, Idempotency-Key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}

function json(request: Request, env: Env, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(request, env) },
  })
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  let mismatch = left.length ^ right.length
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i++) mismatch |= (left[i % Math.max(1, left.length)] || 0) ^ (right[i % Math.max(1, right.length)] || 0)
  return mismatch === 0
}

async function hmac(key: BufferSource, message: string): Promise<Uint8Array> {
  const keyBytes = new Uint8Array(key as ArrayBuffer)
  const imported = await crypto.subtle.importKey('raw', keyBytes.buffer, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', imported, new TextEncoder().encode(message)))
}

async function verifyInitData(raw: string, botToken: string): Promise<TelegramUser | null> {
  if (!raw || !botToken || raw.length > 8192) return null
  const params = new URLSearchParams(raw)
  const hash = params.get('hash')
  const authDate = Number(params.get('auth_date'))
  const userRaw = params.get('user')
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash) || !userRaw || !Number.isSafeInteger(authDate)) return null
  const now = Math.floor(Date.now() / 1000)
  if (authDate > now + 60 || now - authDate > MAX_INIT_DATA_AGE_SECONDS) return null

  const dataCheckString = Array.from(params.entries())
    .filter(([key]) => key !== 'hash')
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n')
  const secretKey = await hmac(new TextEncoder().encode(botToken), 'WebAppData')
  const expected = await hmac(new Uint8Array(secretKey).buffer, dataCheckString)
  const supplied = Uint8Array.from(hash.match(/.{2}/g) || [], byte => Number.parseInt(byte, 16))
  if (!constantTimeEqual(expected, supplied)) return null

  try {
    const user = JSON.parse(userRaw) as TelegramUser
    if (!Number.isSafeInteger(user.id) || user.id <= 0) return null
    return user
  } catch {
    return null
  }
}

async function digest(value: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
}

function emptyPlayer(user: TelegramUser): Player {
  const now = Date.now()
  const plots: Plot[] = PLOT_POSITIONS.map((position, id) => ({
    id, state: 'empty', cropId: null, plantedAt: null, readyAt: null, x: position.x, y: position.y,
  }))
  return {
    id: `player_${user.id}`,
    telegramId: user.id,
    name: (user.first_name || user.username || 'Фермер').slice(0, 32),
    level: 1,
    xp: 0,
    coins: GAME_CONFIG.startingCoins,
    gems: 0,
    plots,
    animals: [
      { id: 'animal_1', animalId: 'chicken', name: 'Курочка', fedUntil: now + 86_400_000, lastProductAt: now, productReady: false },
      { id: 'animal_2', animalId: 'chicken', name: 'Петушок', fedUntil: now + 86_400_000, lastProductAt: now, productReady: false },
    ],
    inventory: {},
    barnCapacity: GAME_CONFIG.barnCapacity,
    barnUsed: 0,
    lastSave: now,
    tutorialStep: 0,
  }
}

function normalizePlayer(player: Player, user: TelegramUser): Player {
  const template = emptyPlayer(user)
  if (!player || player.telegramId !== user.id) return template
  return {
    ...template,
    ...player,
    id: `player_${user.id}`,
    telegramId: user.id,
    name: (user.first_name || user.username || player.name || 'Фермер').slice(0, 32),
    plots: Array.isArray(player.plots) && player.plots.length === PLOT_POSITIONS.length ? player.plots : template.plots,
    animals: Array.isArray(player.animals) ? player.animals : template.animals,
    inventory: player.inventory && typeof player.inventory === 'object' ? player.inventory : {},
    barnCapacity: GAME_CONFIG.barnCapacity,
  }
}

function updateTimedState(player: Player, now: number): void {
  for (const plot of player.plots) {
    if (plot.state === 'planted' && plot.readyAt !== null && now >= plot.readyAt) plot.state = 'ready'
  }
  for (const animal of player.animals) {
    if (animal.fedUntil < now || animal.productReady) continue
    const config = GAME_CONFIG.animals.find(item => item.id === animal.animalId)
    if (config && now - animal.lastProductAt >= config.produceTime * 1000) animal.productReady = true
  }
  player.lastSave = now
}

async function loadPlayer(env: Env, user: TelegramUser): Promise<Player> {
  const row = await env.DB.prepare('SELECT state_json FROM mf_players WHERE telegram_id = ?').bind(String(user.id)).first<{ state_json: string }>()
  if (!row) {
    const player = emptyPlayer(user)
    await savePlayer(env, player)
    return player
  }
  const player = normalizePlayer(JSON.parse(row.state_json) as Player, user)
  updateTimedState(player, Date.now())
  return player
}

async function savePlayer(env: Env, player: Player): Promise<void> {
  const now = Date.now()
  player.lastSave = now
  await env.DB.prepare(`INSERT INTO mf_players (telegram_id, name, level, xp, coins, gems, barn_capacity, state_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(telegram_id) DO UPDATE SET name=excluded.name, level=excluded.level, xp=excluded.xp,
    coins=excluded.coins, gems=excluded.gems, barn_capacity=excluded.barn_capacity,
    state_json=excluded.state_json, updated_at=excluded.updated_at`)
    .bind(String(player.telegramId), player.name, player.level, player.xp, player.coins, player.gems, player.barnCapacity, JSON.stringify(player), now)
    .run()
}

async function authenticate(request: Request, env: Env): Promise<{ id: number; name: string } | null> {
  const initData = request.headers.get('X-Telegram-Init-Data')
  if (initData) {
    const user = await verifyInitData(initData, env.BOT_TOKEN)
    return user ? { id: user.id, name: user.first_name || user.username || 'Фермер' } : null
  }

  const authorization = request.headers.get('Authorization') || ''
  if (!authorization.startsWith('Bearer ')) return null
  const token = authorization.slice(7)
  if (token.length < 32 || token.length > 256) return null
  const row = await env.DB.prepare(`SELECT telegram_id, expires_at FROM mf_sessions WHERE token_hash = ?`)
    .bind(await digest(token)).first<{ telegram_id: string; expires_at: number }>()
  if (!row || row.expires_at <= Date.now()) return null
  const playerRow = await env.DB.prepare('SELECT name FROM mf_players WHERE telegram_id = ?').bind(row.telegram_id).first<{ name: string }>()
  if (!playerRow) return null
  return { id: Number(row.telegram_id), name: playerRow.name }
}

async function bootstrap(env: Env): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS mf_players (
      telegram_id TEXT PRIMARY KEY, name TEXT NOT NULL, level INTEGER NOT NULL DEFAULT 1,
      xp INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 500, gems INTEGER NOT NULL DEFAULT 0,
      barn_capacity INTEGER NOT NULL DEFAULT 100, state_json TEXT NOT NULL, updated_at INTEGER NOT NULL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS mf_sessions (
      token_hash TEXT PRIMARY KEY, telegram_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS mf_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, telegram_id TEXT NOT NULL, action TEXT NOT NULL,
      amount INTEGER NOT NULL, balance_after INTEGER NOT NULL, request_id TEXT NOT NULL,
      created_at INTEGER NOT NULL, UNIQUE (telegram_id, request_id)
    )`),
  ])
}

async function recordTransaction(env: Env, player: Player, action: string, amount: number, requestId: string): Promise<void> {
  await env.DB.prepare(`INSERT INTO mf_transactions (telegram_id, action, amount, balance_after, request_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(String(player.telegramId), action, amount, player.coins, requestId, Date.now())
    .run()
}

function levelUp(player: Player): void {
  while (player.level < GAME_CONFIG.levels.length) {
    const next = GAME_CONFIG.levels[player.level]
    if (!next || player.xp < next.xpRequired) break
    player.level += 1
    player.coins += next.rewards.coins || 0
    player.gems += next.rewards.gems || 0
  }
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) })
  if (url.pathname === '/api/health' && request.method === 'GET') {
    return json(request, env, { ok: true, service: 'my-farm-api', serverTime: Date.now() })
  }

  if (url.pathname === '/api/telegram/webhook' && request.method === 'POST') {
    const update = await request.json().catch(() => null) as { message?: { text?: string; chat?: { id?: number } } } | null
    const text = update?.message?.text
    const chatId = update?.message?.chat?.id
    if (!text || !chatId) return json(request, env, { ok: true })
    if (text === '/start' || text.startsWith('/start ')) {
      const webAppUrl = env.WEB_APP_URL
      if (!webAppUrl || !webAppUrl.startsWith('https://')) {
        return json(request, env, { ok: false, error: 'WEB_APP_URL is not configured' }, 500)
      }
      const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: 'Добро пожаловать на ферму! Нажмите «Играть», чтобы продолжить.',
          reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: webAppUrl } }]] },
        }),
      })
      return json(request, env, { ok: response.ok }, response.ok ? 200 : 502)
    }
    return json(request, env, { ok: true })
  }

  if (url.pathname === '/api/auth/telegram' && request.method === 'POST') {
    await bootstrap(env)
    const initData = request.headers.get('X-Telegram-Init-Data') || ''
    const user = await verifyInitData(initData, env.BOT_TOKEN)
    if (!user) return json(request, env, { ok: false, error: 'Invalid or expired Telegram initData' }, 401)
    const player = await loadPlayer(env, user)
    const rawToken = `${crypto.randomUUID()}_${hex(crypto.getRandomValues(new Uint8Array(32)))}`
    const now = Date.now()
    await env.DB.prepare('INSERT INTO mf_sessions (token_hash, telegram_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(await digest(rawToken), String(user.id), now + SESSION_LIFETIME_MS, now).run()
    return json(request, env, { ok: true, sessionToken: rawToken, player, serverTime: now })
  }

  const user = await authenticate(request, env)
  if (!user) return json(request, env, { ok: false, error: 'Unauthorized: Telegram initData/session required' }, 401)
  const telegramUser: TelegramUser = { id: user.id, first_name: user.name }

  if (url.pathname === '/api/farm' && request.method === 'GET') {
    const player = await loadPlayer(env, telegramUser)
    await savePlayer(env, player)
    return json(request, env, { ok: true, player, serverTime: Date.now() })
  }

  if (url.pathname === '/api/farm/plant' && request.method === 'POST') {
    const body = await request.json().catch(() => ({})) as { plotId?: number; cropId?: string }
    if (!Number.isSafeInteger(body.plotId) || typeof body.cropId !== 'string') return json(request, env, { ok: false, error: 'Invalid input' }, 400)
    const crop = getCrop(body.cropId)
    if (!crop) return json(request, env, { ok: false, error: 'Unknown crop' }, 400)
    const requestId = request.headers.get('Idempotency-Key')
    if (!requestId || requestId.length > 128) return json(request, env, { ok: false, error: 'Idempotency-Key required' }, 400)
    const existing = await env.DB.prepare('SELECT 1 AS found FROM mf_transactions WHERE telegram_id = ? AND request_id = ?')
      .bind(String(user.id), requestId).first<{ found: number }>()
    if (existing) return json(request, env, { ok: false, error: 'Duplicate request' }, 409)
    const player = await loadPlayer(env, telegramUser)
    const plot = player.plots.find(item => item.id === body.plotId)
    if (!plot || plot.state !== 'empty') return json(request, env, { ok: false, error: 'Plot unavailable' }, 400)
    if (player.level < crop.unlockLevel) return json(request, env, { ok: false, error: 'Crop locked' }, 400)
    if (player.coins < crop.seedCost) return json(request, env, { ok: false, error: 'Not enough coins' }, 400)
    const now = Date.now()
    player.coins -= crop.seedCost
    plot.state = 'planted'
    plot.cropId = crop.id
    plot.plantedAt = now
    plot.readyAt = now + crop.growTime * 1000
    await savePlayer(env, player)
    await recordTransaction(env, player, 'plant', -crop.seedCost, requestId)
    return json(request, env, { ok: true, player, serverTime: now })
  }

  if (url.pathname === '/api/farm/harvest' && request.method === 'POST') {
    const body = await request.json().catch(() => ({})) as { plotId?: number }
    if (!Number.isSafeInteger(body.plotId)) return json(request, env, { ok: false, error: 'Invalid plotId' }, 400)
    const requestId = request.headers.get('Idempotency-Key')
    if (!requestId || requestId.length > 128) return json(request, env, { ok: false, error: 'Idempotency-Key required' }, 400)
    const existing = await env.DB.prepare('SELECT 1 AS found FROM mf_transactions WHERE telegram_id = ? AND request_id = ?')
      .bind(String(user.id), requestId).first<{ found: number }>()
    if (existing) return json(request, env, { ok: false, error: 'Duplicate request' }, 409)
    const player = await loadPlayer(env, telegramUser)
    const plot = player.plots.find(item => item.id === body.plotId)
    if (!plot || plot.state !== 'planted' && plot.state !== 'ready' || !plot.cropId || !plot.readyAt || Date.now() < plot.readyAt) {
      return json(request, env, { ok: false, error: 'Crop is not ready' }, 400)
    }
    const crop = getCrop(plot.cropId)
    if (!crop) return json(request, env, { ok: false, error: 'Invalid crop state' }, 400)
    const used = Object.values(player.inventory).reduce((sum, count) => sum + count, 0)
    if (used + crop.yieldAmount > player.barnCapacity) return json(request, env, { ok: false, error: 'Barn full' }, 400)
    const coinsEarned = crop.sellPrice * crop.yieldAmount
    player.coins += coinsEarned
    player.xp += crop.xpReward
    player.inventory[crop.id] = (player.inventory[crop.id] || 0) + crop.yieldAmount
    plot.state = 'empty'
    plot.cropId = null
    plot.plantedAt = null
    plot.readyAt = null
    levelUp(player)
    await savePlayer(env, player)
    await recordTransaction(env, player, 'harvest', coinsEarned, requestId)
    return json(request, env, { ok: true, player, reward: { coins: coinsEarned, xp: crop.xpReward, item: crop.id, quantity: crop.yieldAmount }, serverTime: Date.now() })
  }

  if (url.pathname === '/api/farm/sell' && request.method === 'POST') {
    const body = await request.json().catch(() => ({})) as { itemId?: string; quantity?: number }
    if (typeof body.itemId !== 'string' || !Number.isSafeInteger(body.quantity) || (body.quantity || 0) <= 0) {
      return json(request, env, { ok: false, error: 'Invalid input' }, 400)
    }
    const requestId = request.headers.get('Idempotency-Key')
    if (!requestId || requestId.length > 128) return json(request, env, { ok: false, error: 'Idempotency-Key required' }, 400)
    const existing = await env.DB.prepare('SELECT 1 AS found FROM mf_transactions WHERE telegram_id = ? AND request_id = ?')
      .bind(String(user.id), requestId).first<{ found: number }>()
    if (existing) return json(request, env, { ok: false, error: 'Duplicate request' }, 409)
    const crop = getCrop(body.itemId)
    if (!crop) return json(request, env, { ok: false, error: 'Unknown item' }, 400)
    const player = await loadPlayer(env, telegramUser)
    if ((player.inventory[body.itemId] || 0) < body.quantity!) return json(request, env, { ok: false, error: 'Not enough items' }, 400)
    const earned = crop.sellPrice * body.quantity!
    player.coins += earned
    player.inventory[body.itemId] -= body.quantity!
    if (player.inventory[body.itemId] <= 0) delete player.inventory[body.itemId]
    await savePlayer(env, player)
    await recordTransaction(env, player, 'sell', earned, requestId)
    return json(request, env, { ok: true, player, reward: { coins: earned }, serverTime: Date.now() })
  }

  return json(request, env, { ok: false, error: 'Not Found' }, 404)
}

async function handleWebhook(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const expected = env.WEBHOOK_SECRET
  const actual = request.headers.get('X-Telegram-Bot-Api-Secret-Token')
  if (!expected || actual !== expected) return new Response('Unauthorized', { status: 401 })
  return handleApi(request, env)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/telegram/webhook' && request.method === 'POST') return handleWebhook(request, env)
    return handleApi(request, env)
  },
}
