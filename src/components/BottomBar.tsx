import React from 'react'

interface BottomBarProps {
  activePanel: string
  onPanelChange: (panel: string) => void
}

const BottomBar: React.FC<BottomBarProps> = ({ activePanel, onPanelChange }) => {
  const tabs = [
    { id: 'farm', label: '🌾', text: 'Ферма' },
    { id: 'shop', label: '🏪', text: 'Магазин' },
    { id: 'barn', label: '🏠', text: 'Амбар' },
    { id: 'animals', label: '🐔', text: 'Животные' },
  ]

  return (
    <div style={{ display: 'flex', background: '#2d2d2d', borderTop: '1px solid #444' }}>
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onPanelChange(tab.id)}
          style={{
            flex: 1,
            padding: '8px 4px',
            background: activePanel === tab.id ? '#4a7c2e' : 'transparent',
            color: '#fff',
            border: 'none',
            fontSize: 11,
            cursor: 'pointer',
          }}
        >
          <div style={{ fontSize: 18 }}>{tab.label}</div>
          <div>{tab.text}</div>
        </button>
      ))}
    </div>
  )
}

export default BottomBar