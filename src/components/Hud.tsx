import React from 'react'

interface HudProps {
  level: number
  xp: number
  xpNext: number
  coins: number
  gems: number
  barnUsed: number
  barnCapacity: number
}

const Hud: React.FC<HudProps> = ({ level, xp, xpNext, coins, gems, barnUsed, barnCapacity }) => {
  const xpPct = xpNext > 0 ? Math.min(100, (xp / xpNext) * 100) : 0

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '6px 12px',
      background: 'rgba(0,0,0,0.7)',
      color: '#fff',
      fontSize: 13,
      flexWrap: 'wrap',
    }}>
      <div style={{ fontWeight: 'bold', background: '#4a7c2e', padding: '2px 8px', borderRadius: 4 }}>
        УР {level}
      </div>
      <div style={{ flex: 1, minWidth: 80 }}>
        <div style={{ background: '#333', height: 6, borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ background: '#8bc34a', height: 6, width: `${xpPct}%`, borderRadius: 3 }} />
        </div>
      </div>
      <span style={{ color: '#ffd700' }}>🪙 {coins}</span>
      <span style={{ color: '#00bcd4' }}>💎 {gems}</span>
      <span style={{ color: '#a1887f', fontSize: 12 }}>
        🏠 {barnUsed}/{barnCapacity}
      </span>
    </div>
  )
}

export default Hud