import React from 'react'
import type { Player } from '../game/types'
import { getCrop } from '../game/config'

interface BarnPanelProps {
  player: Player
  barnUsed: number
  onSell: (itemId: string, qty: number) => void
  onClose: () => void
}

const BarnPanel: React.FC<BarnPanelProps> = ({ player, barnUsed, onSell, onClose }) => {
  const items = Object.entries(player.inventory).filter(([, qty]) => qty > 0)
  const fillPct = player.barnCapacity > 0 ? (barnUsed / player.barnCapacity) * 100 : 0

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
      zIndex: 100, padding: 16, overflowY: 'auto', color: '#fff',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Амбар</h2>
        <button onClick={onClose} style={{ background: '#c33', border: 'none', color: '#fff', padding: '4px 12px', borderRadius: 4, cursor: 'pointer' }}>
          ✕
        </button>
      </div>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: '#aaa', marginBottom: 4 }}>Заполнено: {barnUsed}/{player.barnCapacity}</div>
        <div style={{ background: '#333', height: 8, borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ background: fillPct > 90 ? '#c33' : '#8bc34a', height: 8, width: `${Math.min(100, fillPct)}%`, borderRadius: 4 }} />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {items.map(([itemId, qty]) => {
          const crop = getCrop(itemId)
          return (
            <div key={itemId} style={{ background: '#333', borderRadius: 8, padding: 10 }}>
              <div style={{ fontWeight: 'bold' }}>{crop?.name || itemId}</div>
              <div style={{ fontSize: 14, color: '#ffd700', margin: '4px 0' }}>
                Количество: {qty}
              </div>
              {crop && (
                <button
                  onClick={() => onSell(itemId, qty)}
                  style={{
                    width: '100%', padding: '6px', borderRadius: 4,
                    background: '#7a5c2e', color: '#fff', border: 'none',
                    cursor: 'pointer', fontSize: 13,
                  }}
                >
                  Продать всё за {crop.sellPrice * qty}🪙
                </button>
              )}
            </div>
          )
        })}
      </div>
      {items.length === 0 && <div style={{ textAlign: 'center', color: '#888', marginTop: 40 }}>Амбар пуст</div>}
    </div>
  )
}

export default BarnPanel