// Типы игровой модели — всё состояние фермы

export type PlotState = 'empty' | 'planted' | 'ready' | 'withered'

export interface Plot {
  id: number
  state: PlotState
  cropId: string | null
  plantedAt: number | null // server timestamp ms
  readyAt: number | null
  x: number
  y: number
}

export interface Animal {
  id: string
  animalId: string
  name: string
  fedUntil: number
  lastProductAt: number
  productReady: boolean
}

export interface Inventory {
  [itemId: string]: number
}

export interface Player {
  id: string
  telegramId: number
  name: string
  level: number
  xp: number
  coins: number
  gems: number
  plots: Plot[]
  animals: Animal[]
  inventory: Inventory
  barnCapacity: number
  barnUsed: number
  lastSave: number
  tutorialStep: number
}

export interface GameState {
  player: Player
  serverTime: number // server time at last sync
}