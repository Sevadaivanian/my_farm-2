import { GAME_CONFIG, getCrop } from './config'
import type { Player, Plot, PlotState, GameState } from './types'

const PLOT_POSITIONS = [
  { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 },
  { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 },
]

function getNow(): number {
  return Date.now()
}

export function createPlayer(telegramId: number, name: string): Player {
  const config = GAME_CONFIG
  const plots: Plot[] = PLOT_POSITIONS.map((pos, i) => ({
    id: i,
    state: 'empty' as PlotState,
    cropId: null,
    plantedAt: null,
    readyAt: null,
    x: pos.x,
    y: pos.y,
  }))

  return {
    id: `player_${telegramId}`,
    telegramId,
    name: name || 'Фермер',
    level: 1,
    xp: 0,
    coins: config.startingCoins,
    gems: 0,
    plots,
    animals: [
      { id: 'animal_1', animalId: 'chicken', name: 'Курочка', fedUntil: getNow() + 86400000, lastProductAt: getNow(), productReady: false },
      { id: 'animal_2', animalId: 'chicken', name: 'Петушок', fedUntil: getNow() + 86400000, lastProductAt: getNow(), productReady: false },
    ],
    inventory: {},
    barnCapacity: config.barnCapacity,
    barnUsed: 0,
    lastSave: getNow(),
    tutorialStep: 0,
  }
}

// Учёт времени роста на сервере
export function updatePlots(player: Player, serverTime: number): boolean {
  let changed = false
  for (const plot of player.plots) {
    if (plot.state === 'planted' && plot.readyAt && serverTime >= plot.readyAt) {
      plot.state = 'ready'
      changed = true
    }
  }
  return changed
}

export function plantCrop(player: Player, plotId: number, cropId: string): string | null {
  const plot = player.plots.find(p => p.id === plotId)
  if (!plot) return 'Участок не найден'
  if (plot.state !== 'empty') return 'Участок уже занят'

  const crop = getCrop(cropId)
  if (!crop) return 'Неизвестная культура'

  if (player.level < crop.unlockLevel) return 'Уровень слишком низкий'

  const seedCost = crop.seedCost
  if (player.coins < seedCost) return 'Недостаточно монет'

  const now = getNow()

  player.coins -= seedCost
  plot.state = 'planted'
  plot.cropId = cropId
  plot.plantedAt = now
  plot.readyAt = now + crop.growTime * 1000

  return null
}

export function harvestPlot(player: Player, plotId: number): { coins: number; xp: number; items: Record<string, number> } | string {
  const plot = player.plots.find(p => p.id === plotId)
  if (!plot) return 'Участок не найден'

  if (plot.state !== 'ready') return 'Урожай ещё не готов'
  if (!plot.cropId) return 'Ошибка данных'

  const crop = getCrop(plot.cropId)
  if (!crop) return 'Неизвестная культура'

  const coins = crop.sellPrice * crop.yieldAmount
  const xp = crop.xpReward
  const items: Record<string, number> = {}
  items[plot.cropId] = crop.yieldAmount

  // Проверка вместимости амбара
  const totalItems = Object.values(player.inventory).reduce((a, b) => a + b, 0)
  if (totalItems + crop.yieldAmount > player.barnCapacity) {
    return 'Амбар переполнен! Улучшите амбар или продайте товары.'
  }

  player.coins += coins
  player.xp += xp
  for (const [id, qty] of Object.entries(items)) {
    player.inventory[id] = (player.inventory[id] || 0) + qty
  }

  // Обновление уровня
  checkLevelUp(player)

  plot.state = 'empty'
  plot.cropId = null
  plot.plantedAt = null
  plot.readyAt = null

  return { coins, xp, items }
}

export function sellItem(player: Player, itemId: string, quantity: number): { coins: number } | string {
  const crop = getCrop(itemId)
  if (!crop) return 'Неизвестный товар'
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return 'Некорректное количество'

  const available = player.inventory[itemId] || 0
  if (available < quantity) return 'Недостаточно товара'

  const coins = crop.sellPrice * quantity
  player.coins += coins
  player.inventory[itemId] -= quantity
  if (player.inventory[itemId] <= 0) delete player.inventory[itemId]

  return { coins }
}

export function collectAnimalProduct(player: Player, animalId: string): { coins: number; xp: number; item: string; qty: number } | string {
  const animal = player.animals.find(a => a.id === animalId)
  if (!animal) return 'Животное не найдено'
  if (!animal.productReady) return 'Продукт ещё не готов'

  const animalCfg = GAME_CONFIG.animals.find(a => a.id === animal.animalId)
  if (!animalCfg) return 'Неизвестный тип животного'

  const now = getNow()
  const totalItems = Object.values(player.inventory).reduce((a, b) => a + b, 0)
  if (totalItems + 1 > player.barnCapacity) return 'Амбар переполнен'

  player.inventory[animalCfg.productId] = (player.inventory[animalCfg.productId] || 0) + 1
  const coins = Math.floor(animalCfg.buyPrice * 0.3)
  player.coins += coins
  player.xp += animalCfg.xpReward

  animal.lastProductAt = now
  animal.productReady = false

  checkLevelUp(player)

  return { coins, xp: animalCfg.xpReward, item: animalCfg.productId, qty: 1 }
}

export function feedAnimal(player: Player, animalId: string): string | null {
  const animal = player.animals.find(a => a.id === animalId)
  if (!animal) return 'Животное не найдено'

  const wheat = player.inventory['wheat'] || 0
  if (wheat < 2) return 'Недостаточно пшеницы для корма'

  player.inventory['wheat'] -= 2
  if (player.inventory['wheat'] <= 0) delete player.inventory['wheat']

  animal.fedUntil = getNow() + 86400000 // +24h
  return null
}

export function updateAnimalProducts(player: Player, serverTime: number): boolean {
  let changed = false
  for (const animal of player.animals) {
    if (animal.fedUntil < serverTime) continue
    const animalCfg = GAME_CONFIG.animals.find(a => a.id === animal.animalId)
    if (!animalCfg) continue
    const elapsed = serverTime - animal.lastProductAt
    if (!animal.productReady && elapsed >= animalCfg.produceTime * 1000) {
      animal.productReady = true
      changed = true
    }
  }
  return changed
}

function checkLevelUp(player: Player): void {
  const currentLevel = GAME_CONFIG.levels.find(l => l.level === player.level)
  if (!currentLevel) return
  const nextLevel = GAME_CONFIG.levels.find(l => l.level === player.level + 1)
  if (!nextLevel) return
  while (player.xp >= nextLevel.xpRequired) {
    player.level++
    const rewards = nextLevel.rewards
    if (rewards.coins) player.coins += rewards.coins
    if (rewards.gems) player.gems += rewards.gems
    const next = GAME_CONFIG.levels.find(l => l.level === player.level + 1)
    if (!next) break
  }
}

export function getGameState(player: Player): GameState {
  const serverTime = getNow()
  updatePlots(player, serverTime)
  updateAnimalProducts(player, serverTime)
  return { player, serverTime }
}

export function getBarnUsage(player: Player): number {
  return Object.values(player.inventory).reduce((a, b) => a + b, 0)
}