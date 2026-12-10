import React from 'react'
import { GAME_CONFIG } from '../game/config'
import type { Player } from '../game/types'

interface AnimalsPanelProps {
  player: Player
  onFeed: (animalId: string) => void
  onCollect: (animalId: string) => void
  onClose: () => void
}

const AnimalsPanel: React.FC<AnimalsPanelProps> = ({ player, onFeed, onCollect, onClose }) => {
  const animals = player.animals

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
      zIndex: 100, padding: 16, overflowY: 'auto', color: '#fff',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Животные</h2>
        <button onClick={onClose} style={{ background: '#c33', border: 'none', color: '#fff', padding: '4px 12px', borderRadius: 4, cursor: 'pointer' }}>
          ✕
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {animals.map(animal => {
          const cfg = GAME_CONFIG.animals.find(a => a.id === animal.animalId)
          const fed = animal.fedUntil > Date.now()
          return (
            <div key={animal.id} style={{ background: '#333', borderRadius: 8, padding: 10 }}>
              <div style={{ fontWeight: 'bold' }}>{cfg?.name || animal.animalId}</div>
              <div style={{ fontSize: 12, color: fed ? '#8bc34a' : '#c33', margin: '4px 0' }}>
                {fed ? 'Сыта 🟢' : 'Голодна 🔴'}
              </div>
              {animal.productReady && (
                <div style={{ fontSize: 12, color: '#ffd700', marginBottom: 4 }}>Продукт готов! 🎉</div>
              )}
              <div style={{ display: 'flex', gap: 4 }}>
                {!fed && (
                  <button
                    onClick={() => onFeed(animal.id)}
                    disabled={(player.inventory['wheat'] || 0) < 2}
                    style={{
                      flex: 1, padding: '6px', borderRadius: 4,
                      background: (player.inventory['wheat'] || 0) >= 2 ? '#7a5c2e' : '#555',
                      color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12,
                    }}
                  >
                    Кормить
                  </button>
                )}
                {animal.productReady && (
                  <button
                    onClick={() => onCollect(animal.id)}
                    style={{
                      flex: 1, padding: '6px', borderRadius: 4,
                      background: '#4a7c2e', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12,
                    }}
                  >
                    Собрать 🥚
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default AnimalsPanel