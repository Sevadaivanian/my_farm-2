import { useState, useCallback, useMemo } from 'react'
import { useGame } from './hooks/useGame'
import { GAME_CONFIG, getCrop } from './game/config'
import IsometricMap from './components/IsometricMap'
import Hud from './components/Hud'
import BottomBar from './components/BottomBar'
import ShopPanel from './components/ShopPanel'
import BarnPanel from './components/BarnPanel'
import AnimalsPanel from './components/AnimalsPanel'
import './App.css'

function App() {
  const { player, gameReady, barnUsed, handlePlant, handleHarvest, handleSell, handleFeed, handleCollect } = useGame()
  const [activePanel, setActivePanel] = useState('farm')
  const [modal, setModal] = useState<string | null>(null)
  const [selectedPlot, setSelectedPlot] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const nextLevelXp = useMemo(() => {
    if (!player) return 50
    return GAME_CONFIG.levels.find(l => l.level === player.level + 1)?.xpRequired || player.xp
  }, [player])

  const showNotice = useCallback((message: string) => {
    setNotice(message)
    setTimeout(() => setNotice(null), 2500)
  }, [])

  const onPlotClick = useCallback((plotId: number) => {
    if (!player) return
    const plot = player.plots.find(p => p.id === plotId)
    if (!plot) return
    setSelectedPlot(plotId)
    if (plot.state === 'empty') {
      setModal('plant')
    } else if (plot.state === 'ready') {
      const result = handleHarvest(plotId)
      if (typeof result === 'string') {
        showNotice(result)
      } else if (result) {
        showNotice(`+${result.coins} монет, +${result.xp} опыта`)
      }
    } else if (plot.state === 'planted') {
      const crop = plot.cropId ? getCrop(plot.cropId) : null
      showNotice(`${crop?.name || 'Урожай'} растёт...`)
    }
  }, [player, handleHarvest, showNotice])

  const onPlant = useCallback((cropId: string) => {
    if (selectedPlot === null) return
    const error = handlePlant(selectedPlot, cropId)
    if (error) {
      showNotice(error)
    } else {
      const crop = getCrop(cropId)
      showNotice(`${crop?.name} посажена!`)
    }
    setModal(null)
  }, [selectedPlot, handlePlant, showNotice])

  const onSell = useCallback((itemId: string, qty: number) => {
    const result = handleSell(itemId, qty)
    if (typeof result === 'string') showNotice(result)
    else if (result) showNotice(`Продано за ${result.coins} монет`)
  }, [handleSell, showNotice])

  const onFeed = useCallback((animalId: string) => {
    const error = handleFeed(animalId)
    if (error) showNotice(error)
    else showNotice('Животное накормлено!')
  }, [handleFeed, showNotice])

  const onCollect = useCallback((animalId: string) => {
    const result = handleCollect(animalId)
    if (typeof result === 'string') showNotice(result)
    else if (result) showNotice(`+${result.qty} товар, +${result.coins} монет`)
  }, [handleCollect, showNotice])

  if (!gameReady || !player) {
    return <div className="loading">Загрузка фермы...</div>
  }

  const readyCount = player.plots.filter(p => p.state === 'ready').length

  return (
    <div className="game-shell">
      <header className="top-header">
        <div className="avatar">{player.name.charAt(0).toUpperCase()}</div>
        <div className="player-name">{player.name}</div>
        <Hud
          level={player.level}
          xp={player.xp}
          xpNext={nextLevelXp}
          coins={player.coins}
          gems={player.gems}
          barnUsed={barnUsed}
          barnCapacity={player.barnCapacity}
        />
      </header>

      <div className="farm-toolbar">
        <div className="farm-title">Моя ферма</div>
        <div className="weather">🌤️ <span>Солнечно</span></div>
        <button className="toolbar-btn" onClick={() => setActivePanel('shop')}>Магазин</button>
      </div>

      <main className="farm-area">
        <div className="map-wrap">
          <div className="skyline">
            <div className="sun" />
            <div className="cloud cloud-one" />
            <div className="cloud cloud-two" />
            <div className="hill hill-back" />
            <div className="hill hill-front" />
          </div>
          <div className="map-content">
            <div className="landscape-tree tree-one"><span /><i /></div>
            <div className="landscape-tree tree-two"><span /><i /></div>
            <div className="landscape-tree tree-three"><span /><i /></div>
            <div className="barn-building"><div className="roof"/><div className="building-body"><div className="door"/><div className="window"/></div><span className="building-label">АМБАР</span></div>
            <div className="coop-building"><div className="coop-roof"/><div className="building-body"><div className="door"/></div><span className="building-label">КУРЯТНИК</span></div>
            <div className="chicken chicken-one"><span className="chicken-body"/><span className="chicken-head"/></div>
            <div className="chicken chicken-two"><span className="chicken-body"/><span className="chicken-head"/></div>
            <div className="flowers flower-one"/><div className="flowers flower-two"/><div className="flowers flower-three"/>
            <IsometricMap plots={player.plots} readyCount={readyCount} onPlotClick={onPlotClick} />
          </div>
        </div>
        <div className="farm-hint">
          {readyCount > 0 ? `Урожай готов! Нажмите на грядку, чтобы собрать (${readyCount})` : 'Нажмите на пустую грядку, чтобы посадить семена'}
        </div>
      </main>

      {activePanel === 'barn' && <BarnPanel player={player} barnUsed={barnUsed} onSell={onSell} onClose={() => setActivePanel('farm')} />}
      {activePanel === 'shop' && <ShopPanel player={player} onBuyCrop={(cropId) => {
        const emptyPlot = player.plots.find(plot => plot.state === 'empty')
        if (!emptyPlot) {
          showNotice('Нет пустых грядок')
          return
        }
        const error = handlePlant(emptyPlot.id, cropId)
        if (error) showNotice(error)
        else showNotice(`${getCrop(cropId)?.name} посажена!`)
      }} onClose={() => setActivePanel('farm')} />}
      {activePanel === 'animals' && <AnimalsPanel player={player} onFeed={onFeed} onCollect={onCollect} onClose={() => setActivePanel('farm')} />}

      <BottomBar activePanel={activePanel} onPanelChange={setActivePanel} />

      {modal === 'plant' && selectedPlot !== null && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h2>Выберите семена</h2><button onClick={() => setModal(null)}>✕</button></div>
            <div className="seed-list">
              {GAME_CONFIG.crops.filter(c => c.unlockLevel <= player.level).map(crop => (
                <button className="seed-option" key={crop.id} disabled={player.coins < crop.seedCost} onClick={() => onPlant(crop.id)}>
                  <span className="seed-icon">{crop.id === 'wheat' ? '🌾' : crop.id === 'corn' ? '🌽' : crop.id === 'carrot' ? '🥕' : crop.id === 'potato' ? '🥔' : '🌱'}</span>
                  <span className="seed-name">{crop.name}<small>{Math.ceil(crop.growTime / 60)} мин · урожай ×{crop.yieldAmount}</small></span>
                  <span className="seed-price">{crop.seedCost} 🪙</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {notice && <div className="toast">{notice}</div>}
    </div>
  )
}

export default App
