// Все игровые параметры в одном месте для лёгкой балансировки

export interface CropConfig {
  id: string
  name: string
  seedCost: number
  growTime: number // seconds
  yieldAmount: number
  xpReward: number
  sellPrice: number
  unlockLevel: number
  stages: number // visual growth stages
}

export interface AnimalConfig {
  id: string
  name: string
  buyPrice: number
  productId: string
  productName: string
  produceTime: number // seconds
  feedRequired: number
  xpReward: number
  unlockLevel: number
}

export interface BuildingConfig {
  id: string
  name: string
  cost: number
  unlockLevel: number
  width: number
  height: number
  description: string
}

export interface LevelConfig {
  level: number
  xpRequired: number
  rewards: { coins?: number; gems?: number; items?: string[] }
  unlocks: string[] // ids of unlocked crops/animals/buildings
}

export interface GameConfig {
  crops: CropConfig[]
  animals: AnimalConfig[]
  buildings: BuildingConfig[]
  levels: LevelConfig[]
  startingCoins: number
  startingPlots: number
  barnCapacity: number
}

const CROPS: CropConfig[] = [
  { id: 'wheat', name: 'Пшеница', seedCost: 3, growTime: 120, yieldAmount: 2, xpReward: 5, sellPrice: 4, unlockLevel: 1, stages: 4 },
  { id: 'corn', name: 'Кукуруза', seedCost: 5, growTime: 300, yieldAmount: 2, xpReward: 8, sellPrice: 7, unlockLevel: 2, stages: 4 },
  { id: 'carrot', name: 'Морковь', seedCost: 6, growTime: 420, yieldAmount: 3, xpReward: 10, sellPrice: 5, unlockLevel: 3, stages: 4 },
  { id: 'potato', name: 'Картофель', seedCost: 7, growTime: 540, yieldAmount: 3, xpReward: 12, sellPrice: 6, unlockLevel: 4, stages: 4 },
  { id: 'tomato', name: 'Помидоры', seedCost: 10, growTime: 720, yieldAmount: 3, xpReward: 15, sellPrice: 9, unlockLevel: 5, stages: 5 },
  { id: 'cabbage', name: 'Капуста', seedCost: 9, growTime: 600, yieldAmount: 2, xpReward: 13, sellPrice: 10, unlockLevel: 6, stages: 4 },
  { id: 'beet', name: 'Свёкла', seedCost: 8, growTime: 480, yieldAmount: 3, xpReward: 11, sellPrice: 7, unlockLevel: 7, stages: 4 },
  { id: 'strawberry', name: 'Клубника', seedCost: 15, growTime: 900, yieldAmount: 4, xpReward: 20, sellPrice: 12, unlockLevel: 8, stages: 5 },
  { id: 'raspberry', name: 'Малина', seedCost: 18, growTime: 1080, yieldAmount: 4, xpReward: 22, sellPrice: 14, unlockLevel: 10, stages: 5 },
  { id: 'pumpkin', name: 'Тыква', seedCost: 20, growTime: 1200, yieldAmount: 3, xpReward: 25, sellPrice: 18, unlockLevel: 12, stages: 5 },
  { id: 'sunflower', name: 'Подсолнечник', seedCost: 12, growTime: 660, yieldAmount: 3, xpReward: 14, sellPrice: 11, unlockLevel: 9, stages: 4 },
  { id: 'cotton', name: 'Хлопок', seedCost: 14, growTime: 840, yieldAmount: 2, xpReward: 16, sellPrice: 13, unlockLevel: 11, stages: 4 },
]

const ANIMALS: AnimalConfig[] = [
  { id: 'chicken', name: 'Курица', buyPrice: 50, productId: 'egg', productName: 'Яйцо', produceTime: 600, feedRequired: 2, xpReward: 5, unlockLevel: 1 },
  { id: 'cow', name: 'Корова', buyPrice: 200, productId: 'milk', productName: 'Молоко', produceTime: 1800, feedRequired: 4, xpReward: 15, unlockLevel: 5 },
  { id: 'pig', name: 'Свинья', buyPrice: 150, productId: 'meat', productName: 'Мясо', produceTime: 2400, feedRequired: 5, xpReward: 18, unlockLevel: 7 },
  { id: 'sheep', name: 'Овца', buyPrice: 180, productId: 'wool', productName: 'Шерсть', produceTime: 2100, feedRequired: 4, xpReward: 16, unlockLevel: 6 },
  { id: 'goat', name: 'Коза', buyPrice: 160, productId: 'goat_milk', productName: 'Козье молоко', produceTime: 1500, feedRequired: 3, xpReward: 14, unlockLevel: 4 },
  { id: 'bee', name: 'Пчела', buyPrice: 100, productId: 'honey', productName: 'Мёд', produceTime: 3600, feedRequired: 1, xpReward: 20, unlockLevel: 8 },
]

const BUILDINGS: BuildingConfig[] = [
  { id: 'barn', name: 'Амбар', cost: 0, unlockLevel: 1, width: 2, height: 2, description: 'Хранилище урожая' },
  { id: 'coop', name: 'Курятник', cost: 0, unlockLevel: 1, width: 2, height: 2, description: 'Дом для кур' },
  { id: 'mill', name: 'Мельница', cost: 500, unlockLevel: 4, width: 2, height: 2, description: 'Перемалывает пшеницу в муку' },
  { id: 'bakery', name: 'Пекарня', cost: 800, unlockLevel: 6, width: 2, height: 2, description: 'Выпекает хлеб' },
  { id: 'dairy', name: 'Молочная', cost: 1000, unlockLevel: 8, width: 2, height: 2, description: 'Производит сыр и масло' },
]

const LEVELS: LevelConfig[] = []
for (let i = 1; i <= 50; i++) {
  LEVELS.push({
    level: i,
    xpRequired: i * 50 + (i - 1) * 20,
    rewards: { coins: i * 50, gems: i % 5 === 0 ? 5 : 0 },
    unlocks: [],
  })
}
LEVELS[0].unlocks = ['wheat', 'chicken']
LEVELS[1].unlocks = ['corn']
LEVELS[2].unlocks = ['carrot']
LEVELS[3].unlocks = ['potato', 'goat']
LEVELS[4].unlocks = ['tomato', 'cow', 'mill']
LEVELS[5].unlocks = ['cabbage', 'sheep']
LEVELS[6].unlocks = ['beet', 'pig', 'bakery']
LEVELS[7].unlocks = ['strawberry', 'bee']
LEVELS[8].unlocks = ['sunflower']
LEVELS[9].unlocks = ['raspberry']
LEVELS[10].unlocks = ['cotton', 'dairy']
LEVELS[11].unlocks = ['pumpkin']
// остальные уровни — расширение территорий и улучшения

export const GAME_CONFIG: GameConfig = {
  crops: CROPS,
  animals: ANIMALS,
  buildings: BUILDINGS,
  levels: LEVELS,
  startingCoins: 500,
  startingPlots: 6,
  barnCapacity: 100,
}

export function getCrop(id: string): CropConfig | undefined {
  return CROPS.find(c => c.id === id)
}

export function getAnimal(id: string): AnimalConfig | undefined {
  return ANIMALS.find(a => a.id === id)
}

export function getLevel(level: number): LevelConfig | undefined {
  return LEVELS.find(l => l.level === level)
}