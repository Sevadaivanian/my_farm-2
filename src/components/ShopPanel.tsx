import React from 'react'
import { GAME_CONFIG } from '../game/config'
import type { Player } from '../game/types'

interface ShopPanelProps {
  player: Player
  onBuyCrop: (cropId: string) => void
  onClose: () => void
}

const ShopPanel: React.FC<ShopPanelProps> = ({ player, onBuyCrop, onClose }) => {
  const available = GAME_CONFIG.crops.filter(c => c.unlockLevel <= player.level)

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
      zIndex: 100, padding: 16, overflowY: 'auto', color: '#fff',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Магазин семян</h2>
        <button onClick={onClose} style={{ background: '#c33', border: 'none', color: '#fff', padding: '4px 12px', borderRadius: 4, cursor: 'pointer' }}>
          ✕
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {available.map(crop => (
          <div key={crop.id} style={{ background: '#333', borderRadius: 8, padding: 10 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{crop.name}</div>
            <div style={{ fontSize: 12, color: '#aaa', marginBottom: 4 }}>
              Рост: {Math.floor(crop.growTime / 60)}м | Урожай: {crop.yieldAmount}шт
            </div>
            <div style={{ fontSize: 12, color: '#aaa', marginBottom: 6 }}>
              Продажа: {crop.sellPrice}🪙 | Опыт: {crop.xpReward}✨
            </div>
            <button
              onClick={() => onBuyCrop(crop.id)}
              style={{
                width: '100%', padding: '6px', borderRadius: 4,
                background: '#4a7c2e', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13,
              }}
            >
              Посадить за {crop.seedCost}🪙
            </button>
          </div>
        ))}
      </div>
      {available.length === 0 && (
        <div style={{ textAlign: 'center', color: '#888', marginTop: 40 }}>Нет доступных семян</div>
      )}
    </div>
  )
}

export default ShopPanel