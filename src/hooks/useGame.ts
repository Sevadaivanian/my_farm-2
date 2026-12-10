import { useState, useCallback, useEffect, useRef } from 'react'
import type { Player } from '../game/types'
import { createPlayer, plantCrop, harvestPlot, sellItem, updatePlots, getBarnUsage, feedAnimal, collectAnimalProduct, updateAnimalProducts } from '../game/engine'
import { saveToLocal, loadFromLocal } from '../game/storage'

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initDataUnsafe?: {
          user?: { id: number; first_name?: string; username?: string }
        }
        ready?: () => void
        expand?: () => void
      }
    }
  }
}

function getTelegramIdentity(): { id: number; name: string } {
  const user = window.Telegram?.WebApp?.initDataUnsafe?.user
  if (user?.id) return { id: user.id, name: user.first_name || user.username || 'Фермер' }
  let id = Number(sessionStorage.getItem('my_farm_dev_id'))
  if (!id) {
    id = Math.floor(Math.random() * 1_000_000_000) + 1
    sessionStorage.setItem('my_farm_dev_id', String(id))
  }
  return { id, name: 'Фермер' }
}

export function useGame() {
  const [player, setPlayer] = useState<Player | null>(null)
  const [gameReady, setGameReady] = useState(false)
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const playerRef = useRef<Player | null>(null)

  const commitPlayer = useCallback((next: Player) => {
    playerRef.current = next
    setPlayer(next)
    saveToLocal(next)
  }, [])

  useEffect(() => {
    const telegram = window.Telegram?.WebApp
    telegram?.ready?.()
    telegram?.expand?.()
    const identity = getTelegramIdentity()
    let saved = loadFromLocal(identity.id)
    if (!saved) {
      saved = createPlayer(identity.id, identity.name)
    }
    playerRef.current = saved
    setPlayer(saved)
    setGameReady(true)
    saveToLocal(saved)

    tickRef.current = setInterval(() => {
      const current = playerRef.current
      if (!current) return
      const now = Date.now()
      const next = structuredClone(current)
      const plotsChanged = updatePlots(next, now)
      const animalsChanged = updateAnimalProducts(next, now)
      if (plotsChanged || animalsChanged) commitPlayer(next)
    }, 1000)

    return () => {
      if (tickRef.current) clearInterval(tickRef.current)
    }
  }, [commitPlayer])

  const handlePlant = useCallback((plotId: number, cropId: string): string | null => {
    if (!playerRef.current) return 'Игра не загружена'
    const next = structuredClone(playerRef.current)
    const error = plantCrop(next, plotId, cropId)
    if (error) return error
    commitPlayer(next)
    return null
  }, [commitPlayer])

  const handleHarvest = useCallback((plotId: number) => {
    if (!playerRef.current) return 'Игра не загружена'
    const next = structuredClone(playerRef.current)
    updatePlots(next, Date.now())
    const result = harvestPlot(next, plotId)
    if (typeof result === 'string') return result
    commitPlayer(next)
    return result
  }, [commitPlayer])

  const handleSell = useCallback((itemId: string, qty: number) => {
    if (!playerRef.current) return 'Игра не загружена'
    const next = structuredClone(playerRef.current)
    const result = sellItem(next, itemId, qty)
    if (typeof result === 'string') return result
    commitPlayer(next)
    return result
  }, [commitPlayer])

  const handleFeed = useCallback((animalId: string) => {
    if (!playerRef.current) return 'Игра не загружена'
    const next = structuredClone(playerRef.current)
    const error = feedAnimal(next, animalId)
    if (error) return error
    commitPlayer(next)
    return null
  }, [commitPlayer])

  const handleCollect = useCallback((animalId: string) => {
    if (!playerRef.current) return 'Игра не загружена'
    const next = structuredClone(playerRef.current)
    const result = collectAnimalProduct(next, animalId)
    if (typeof result === 'string') return result
    commitPlayer(next)
    return result
  }, [commitPlayer])

  const barnUsed = player ? getBarnUsage(player) : 0

  return {
    player,
    gameReady,
    barnUsed,
    handlePlant,
    handleHarvest,
    handleSell,
    handleFeed,
    handleCollect,
  }
}
