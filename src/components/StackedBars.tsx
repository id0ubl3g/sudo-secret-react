import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type BarSeries = {
  name: string
  color: string
}

export type BarDatum = {
  key: string
  label: string
  detail: string
  values: number[]
}

type StackedBarsProps = {
  data: BarDatum[]
  series: BarSeries[]
  height?: number
  maxLabels?: number
  ariaLabel: string
}

const MARGIN = { top: 8, right: 4, bottom: 24, left: 36 }
const SEGMENT_GAP = 2
const RADIUS = 4
const TOOLTIP_GAP = 8
const VIEWPORT_PADDING = 8
const numberFormatter = new Intl.NumberFormat('pt-BR')

function niceMax(value: number): number {
  if (value <= 4) {
    return 4
  }

  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= value / 4) ?? 10
  return Math.ceil(value / (step * magnitude)) * step * magnitude
}

function topRoundedBar(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, height)
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`
}

export default function StackedBars({ data, series, height: fixedHeight, maxLabels = 8, ariaLabel }: StackedBarsProps) {
  const container = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [hover, setHover] = useState<number | null>(null)
  const tooltip = useRef<HTMLDivElement>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{ left: number; top: number } | null>(null)

  useEffect(() => {
    const element = container.current

    if (!element) {
      return
    }

    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const width = size.width
  const height = fixedHeight ?? Math.max(80, size.height)
  const totals = data.map((datum) => datum.values.reduce((sum, value) => sum + value, 0))
  const max = niceMax(Math.max(0, ...totals))
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right)
  const plotHeight = height - MARGIN.top - MARGIN.bottom
  const band = data.length ? plotWidth / data.length : 0
  const barWidth = Math.max(2, Math.min(band - Math.max(1, band * 0.25), 28))
  const labelStep = Math.max(1, Math.ceil(data.length / maxLabels))
  const ticks = [0, max / 2, max]
  const scale = (value: number) => (value / max) * plotHeight
  const hovered = hover === null ? null : data[hover]

  useLayoutEffect(() => {
    if (hover === null || !container.current || !tooltip.current) {
      setTooltipPosition(null)
      return
    }

    const chart = container.current.getBoundingClientRect()
    const box = tooltip.current.getBoundingClientRect()
    const anchorX = chart.left + MARGIN.left + (hover + 0.5) * band
    const barTop = chart.top + MARGIN.top + plotHeight - scale(totals[hover])
    const left = Math.min(Math.max(anchorX - box.width / 2, VIEWPORT_PADDING), window.innerWidth - box.width - VIEWPORT_PADDING)
    const above = barTop - box.height - TOOLTIP_GAP
    const top = above >= VIEWPORT_PADDING ? above : Math.min(barTop + TOOLTIP_GAP, window.innerHeight - box.height - VIEWPORT_PADDING)

    setTooltipPosition({ left, top })
  }, [hover, band, plotHeight, max, totals.join(',')])

  return (
    <div className={fixedHeight ? 'bars' : 'bars is-fill'} ref={container} style={fixedHeight ? { height: fixedHeight } : undefined}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
          {ticks.map((tick) => {
            const y = MARGIN.top + plotHeight - scale(tick)

            return (
              <g key={tick}>
                <line className={tick === 0 ? 'bars-baseline' : 'bars-grid'} x1={MARGIN.left} x2={width - MARGIN.right} y1={y} y2={y} />
                <text className="bars-axis" x={MARGIN.left - 8} y={y} dy="0.32em" textAnchor="end">{numberFormatter.format(tick)}</text>
              </g>
            )
          })}

          {data.map((datum, index) => {
            const x = MARGIN.left + index * band
            const barX = x + (band - barWidth) / 2
            let base = MARGIN.top + plotHeight
            const segments = datum.values.map((value, seriesIndex) => ({ value, seriesIndex })).filter((segment) => segment.value > 0)

            return (
              <g key={datum.key}>
                {hover === index && <rect className="bars-hover" x={x} y={MARGIN.top} width={band} height={plotHeight} />}
                {segments.map((segment, segmentIndex) => {
                  const fullHeight = scale(segment.value)
                  const gap = segmentIndex > 0 ? Math.min(SEGMENT_GAP, fullHeight / 2) : 0
                  const top = base - fullHeight
                  const segmentHeight = Math.max(1, fullHeight - gap)
                  const fill = series[segment.seriesIndex].color
                  base = top

                  return segmentIndex === segments.length - 1
                    ? <path key={segment.seriesIndex} d={topRoundedBar(barX, top, barWidth, segmentHeight, RADIUS)} style={{ fill }} />
                    : <rect key={segment.seriesIndex} x={barX} y={top} width={barWidth} height={segmentHeight} style={{ fill }} />
                })}
                {index % labelStep === 0 && (
                  <text className="bars-axis" x={x + band / 2} y={height - 6} textAnchor="middle">{datum.label}</text>
                )}
                <rect className="bars-hit" x={x} y={MARGIN.top} width={band} height={plotHeight} onMouseEnter={() => setHover(index)} />
              </g>
            )
          })}
        </svg>
      )}

      {hovered && hover !== null && createPortal(
        <div
          ref={tooltip}
          className="bars-tooltip"
          style={tooltipPosition ?? { left: -9999, top: -9999 }}
          role="status"
        >
          <strong>{hovered.detail}</strong>
          {series.map((item, index) => (
            <span key={item.name} className="bars-tooltip-row">
              <span className="legend-swatch" style={{ background: item.color }} />
              <span>{item.name}</span>
              <span className="bars-tooltip-value">{numberFormatter.format(hovered.values[index])}</span>
            </span>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}

export function Legend({ series, totals }: { series: BarSeries[]; totals?: number[] }) {
  return (
    <div className="legend">
      {series.map((item, index) => (
        <span key={item.name} className="legend-item">
          <span className="legend-swatch" style={{ background: item.color }} />
          {item.name}
          {totals && <span className="text-tertiary">{numberFormatter.format(totals[index])}</span>}
        </span>
      ))}
    </div>
  )
}
