import React, { useRef, useEffect, useCallback } from 'react'
import type { Plot } from '../game/types'
import { getCrop } from '../game/config'

interface IsometricMapProps {
  plots: Plot[]
  readyCount: number
  onPlotClick: (plotId: number) => void
}

const TILE_W = 64
const TILE_H = 32
const MAP_WIDTH = 800
const MAP_HEIGHT = 500
const OFFSET_X = MAP_WIDTH / 2
const OFFSET_Y = MAP_HEIGHT * 0.4

const COLORS = {
  grass: '#5a8f3c',
  grassLight: '#6ba343',
  dirt: '#8B6914',
  plant: '#3a7d2c',
  plantStage: ['#4a8f3c', '#5da14a', '#72b85a', '#8ccf6a'],
  ready: '#e8c73a',
}

function drawIsometricTile(ctx: CanvasRenderingContext2D, sx: number, sy: number, fill: string, stroke?: string) {
  const hw = TILE_W / 2
  const hh = TILE_H / 2
  ctx.beginPath()
  ctx.moveTo(sx, sy)
  ctx.lineTo(sx + hw, sy + hh)
  ctx.lineTo(sx, sy + TILE_H)
  ctx.lineTo(sx - hw, sy + hh)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

function isoToScreen(tx: number, ty: number): [number, number] {
  return [
    OFFSET_X + (tx - ty) * (TILE_W / 2),
    OFFSET_Y + (tx + ty) * (TILE_H / 2),
  ]
}

function drawPlot(ctx: CanvasRenderingContext2D, plot: Plot, now: number) {
  const [sx, sy] = isoToScreen(plot.x, plot.y)
  drawIsometricTile(ctx, sx, sy, COLORS.grass, 'rgba(0,0,0,0.1)')
  drawIsometricTile(ctx, sx, sy - 8, COLORS.dirt)

  if (plot.state === 'planted' && plot.cropId && plot.readyAt && plot.plantedAt) {
    const crop = getCrop(plot.cropId)
    const total = plot.readyAt - plot.plantedAt
    const progress = Math.max(0, Math.min(1, (now - plot.plantedAt) / total))
    const stage = Math.min(3, Math.floor(progress * 4))
    const color = COLORS.plantStage[stage] || COLORS.ready
    const stemH = 4 + stage * 6
    ctx.fillStyle = color
    ctx.fillRect(sx - 2, sy - 20 - stemH, 4, stemH)

    ctx.beginPath()
    ctx.moveTo(sx, sy - 22 - stemH)
    ctx.lineTo(sx + 6, sy - 16 - stemH)
    ctx.lineTo(sx, sy - 10 - stemH)
    ctx.lineTo(sx - 6, sy - 16 - stemH)
    ctx.closePath()
    ctx.fillStyle = COLORS.plant
    ctx.fill()

    if (progress < 1) {
      const barW = 30
      const barX = sx - barW / 2
      const barY = sy - 42 - stemH
      ctx.fillStyle = '#333'
      ctx.fillRect(barX - 1, barY - 1, barW + 2, 6)
      ctx.fillStyle = '#4caf50'
      ctx.fillRect(barX, barY, barW * progress, 4)
      ctx.fillStyle = '#fff'
      ctx.font = '9px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(crop?.name ?? '', sx, barY - 3)
    }
  } else if (plot.state === 'ready') {
    drawIsometricTile(ctx, sx, sy - 8, COLORS.ready)
    const glow = Math.sin(now / 300) * 0.15 + 0.85
    ctx.fillStyle = `rgba(255, 215, 0, ${glow * 0.3})`
    ctx.beginPath()
    ctx.arc(sx, sy - 20, 12, 0, Math.PI * 2)
    ctx.fill()
  }
}

const IsometricMap: React.FC<IsometricMapProps> = ({ plots, readyCount, onPlotClick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.max(1, Math.floor(rect.width * dpr))
    const height = Math.max(1, Math.floor(rect.height * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const scale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT)
    const offsetX = (width - MAP_WIDTH * scale) / 2
    const offsetY = (height - MAP_HEIGHT * scale) / 2
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY)
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT)

    for (let tx = 1; tx < 9; tx++) {
      for (let ty = 1; ty < 8; ty++) {
        const [sx, sy] = isoToScreen(tx, ty)
        const shade = (tx + ty) % 2 === 0 ? COLORS.grass : COLORS.grassLight
        drawIsometricTile(ctx, sx, sy, shade, 'rgba(0,0,0,0.05)')
      }
    }

    const now = Date.now()
    for (const plot of plots) drawPlot(ctx, plot, now)

    if (readyCount > 0) {
      ctx.fillStyle = '#fff'
      ctx.font = '14px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`Готово: ${readyCount}`, OFFSET_X, 30)
    }
  }, [plots, readyCount])

  useEffect(() => {
    render()
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(render)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [render])

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const scale = Math.min(rect.width / MAP_WIDTH, rect.height / MAP_HEIGHT)
    const offsetX = (rect.width - MAP_WIDTH * scale) / 2
    const offsetY = (rect.height - MAP_HEIGHT * scale) / 2
    const mx = (e.clientX - rect.left - offsetX) / scale
    const my = (e.clientY - rect.top - offsetY) / scale

    let closest: Plot | null = null
    let closestDist = 40
    for (const plot of plots) {
      const [sx, sy] = isoToScreen(plot.x, plot.y)
      const dx = mx - sx
      const dy = my - sy
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (dist < closestDist) {
        closestDist = dist
        closest = plot
      }
    }
    if (closest) onPlotClick(closest.id)
  }

  return (
    <canvas
      ref={canvasRef}
      width={MAP_WIDTH}
      height={MAP_HEIGHT}
      onClick={handleClick}
      style={{ width: '100%', height: '100%', cursor: 'pointer', display: 'block', position: 'absolute', inset: 0 }}
    />
  )
}

export default IsometricMap