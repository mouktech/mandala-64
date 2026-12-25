import { useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { CellRef, ExportFormat, MandalaGrid, ThemeId } from '../types/grid'
import { getBlockCells, getMiniCells, filledCount, focusCount } from '../hooks/useMandalaStore'
import { EXPORT_SPECS } from '../utils/exportCanvas'

export interface ExportOptions {
  theme: ThemeId
  keepHighlights: boolean
  dimOthers: boolean
  subtitle: string | null
}

interface FrameProps extends ExportOptions {
  grid: MandalaGrid
  format: ExportFormat
  ref?: Ref<HTMLDivElement>
}

/* ───────────── Pixel-exact grid renderer (no container queries, no UI chrome) ───────────── */

function ExportTile({ cell, size, opts, mini }: { cell: CellRef; size: number; opts: ExportOptions; mini: boolean }) {
  const focus = opts.keepHighlights && cell.isFocus
  const dim = opts.keepHighlights && opts.dimOthers && cell.kind === 'habit' && !cell.isFocus
  const k = mini ? 3.05 : 1 // mini cells are 3× larger
  const fs = cell.kind === 'center' ? size * 0.0178 * k : cell.kind === 'pillar' ? size * 0.0148 * k : size * 0.0142 * k
  const cls = [
    'export-tile',
    cell.kind === 'center' ? 'tile-center' : cell.kind === 'pillar' ? 'tile-pillar' : '',
    focus ? 'tile-focus' : '',
  ].join(' ')
  return (
    <div
      className={cls}
      style={{
        fontSize: fs,
        padding: size * 0.0065 * (mini ? 2.2 : 1),
        opacity: dim ? 0.3 : 1,
        fontWeight: cell.kind === 'habit' ? (focus ? 700 : 560) : cell.kind === 'pillar' ? 720 : 780,
      }}
    >
      <span className="tile-text">{cell.text}</span>
      {focus && (
        <span
          style={{
            position: 'absolute',
            top: size * 0.0055 * (mini ? 2 : 1),
            right: size * 0.0055 * (mini ? 2 : 1),
            width: size * 0.0058 * (mini ? 1.8 : 1),
            height: size * 0.0058 * (mini ? 1.8 : 1),
            borderRadius: 999,
            background: 'rgb(var(--accent))',
            boxShadow: '0 0 8px rgb(var(--accent) / var(--glow))',
          }}
        />
      )}
    </div>
  )
}

export function ExportGrid({ grid, size, opts }: { grid: MandalaGrid; size: number; opts: ExportOptions }) {
  const blockGap = Math.max(2, Math.round(size * 0.0042))
  const line = Math.max(0.75, +(size * 0.0012).toFixed(2))
  const radius = size * 0.012

  if (grid.mode === 'mini') {
    return (
      <div
        style={{
          width: size,
          height: size,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: line * 1.6,
          background: 'rgb(var(--line))',
          border: `${blockGap}px solid rgb(var(--block))`,
          borderRadius: radius,
          overflow: 'hidden',
        }}
      >
        {getMiniCells(grid).map((c) => (
          <ExportTile key={c.key} cell={c} size={size} opts={opts} mini />
        ))}
      </div>
    )
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: blockGap,
        padding: blockGap * 0.5,
        background: 'rgb(var(--block))',
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      {Array.from({ length: 9 }, (_, b) => (
        <div
          key={b}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0 }}
        >
          {getBlockCells(grid, b).map((c) => (
            <ExportTile key={c.key} cell={c} size={size} opts={opts} mini={false} />
          ))}
        </div>
      ))}
    </div>
  )
}

/* ───────────── Format-specific frames ───────────── */

const baseFrame = (w: number, h: number): React.CSSProperties => ({
  width: w,
  height: h,
  position: 'relative',
  overflow: 'hidden',
  background: 'radial-gradient(120% 80% at 50% 38%, rgb(var(--surface)) 0%, rgb(var(--bg)) 62%)',
  color: 'rgb(var(--ink))',
  fontFamily: '"Manrope Variable", Manrope, system-ui, sans-serif',
  flexShrink: 0,
})

export function ExportCanvasFrame({ grid, format, ref, ...opts }: FrameProps) {
  const { width, height } = EXPORT_SPECS[format]
  const isMini = grid.mode === 'mini'

  if (format === 'phone') {
    const gridSize = isMini ? 900 : 1050
    return (
      <div ref={ref} data-theme={opts.theme} style={baseFrame(width, height)}>
        {/* ~26% top safe area keeps the lock-screen clock clear of the grid */}
        <div style={{ position: 'absolute', top: Math.round(height * 0.26), left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <ExportGrid grid={grid} size={gridSize} opts={opts} />
          <div style={{ marginTop: 76, textAlign: 'center', maxWidth: 960, padding: '0 40px' }}>
            <div style={{ fontFamily: '"Instrument Serif", Georgia, serif', fontSize: 66, lineHeight: 1.05, letterSpacing: '-0.01em' }}>{grid.title}</div>
            {opts.subtitle && (
              <div style={{ marginTop: 22, fontSize: 24, fontWeight: 700, letterSpacing: '0.34em', textTransform: 'uppercase', color: 'rgb(var(--muted))' }}>
                {opts.subtitle}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (format === 'desktop') {
    const gridSize = isMini ? 820 : 1000
    return (
      <div ref={ref} data-theme={opts.theme} style={{ ...baseFrame(width, height), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <ExportGrid grid={grid} size={gridSize} opts={opts} />
        <div style={{ marginTop: 52, display: 'flex', alignItems: 'baseline', gap: 28, color: 'rgb(var(--muted))' }}>
          <span style={{ fontFamily: '"Instrument Serif", Georgia, serif', fontSize: 40, color: 'rgb(var(--ink))', letterSpacing: '-0.005em' }}>{grid.title}</span>
          {opts.subtitle && (
            <>
              <span style={{ width: 6, height: 6, borderRadius: 99, background: 'rgb(var(--accent))', alignSelf: 'center' }} />
              <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: '0.32em', textTransform: 'uppercase' }}>{opts.subtitle}</span>
            </>
          )}
        </div>
      </div>
    )
  }

  // Printable A4 (794 × 1123 CSS px ≈ 210 × 297 mm)
  const focusList =
    grid.mode === 'mini'
      ? grid.pillars.filter((p) => p.isFocus && p.title.trim()).map((p) => p.title)
      : grid.pillars.flatMap((p) => p.habits.filter((h) => h.isFocus && h.text.trim()).map((h) => h.text))
  const { filled, total } = filledCount(grid)
  return (
    <div
      ref={ref}
      data-theme={opts.theme}
      className="a4-frame"
      style={{ ...baseFrame(width, height), background: 'rgb(var(--bg))', padding: '50px 56px 44px', display: 'flex', flexDirection: 'column' }}
    >
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, borderBottom: '1px solid rgb(var(--line))', paddingBottom: 16 }}>
        <div style={{ minWidth: 0 }}>
          {opts.subtitle && (
            <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgb(var(--accent))', marginBottom: 8 }}>{opts.subtitle}</div>
          )}
          <div style={{ fontFamily: '"Instrument Serif", Georgia, serif', fontSize: 34, lineHeight: 1, letterSpacing: '-0.01em' }}>{grid.title}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 9.5, lineHeight: 1.6, color: 'rgb(var(--muted))', whiteSpace: 'nowrap' }}>
          <div style={{ fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase' }}>Mandala Chart</div>
          <div>
            {filled}/{total} filled · {focusCount(grid)} focus
          </div>
        </div>
      </header>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 26 }}>
        <ExportGrid grid={grid} size={682} opts={opts} />
      </div>

      <footer style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 32, fontSize: 10.5 }}>
        <div>
          <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgb(var(--muted))', marginBottom: 8 }}>Focus habits</div>
          {focusList.length ? (
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', columnCount: 2, columnGap: 16 }}>
              {focusList.slice(0, 10).map((t, i) => (
                <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '3px 0', breakInside: 'avoid', fontWeight: 600 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, border: '1.2px solid rgb(var(--accent))', flexShrink: 0 }} />
                  {t}
                </li>
              ))}
            </ol>
          ) : (
            <div style={{ color: 'rgb(var(--muted))' }}>Star your most important habits to list them here.</div>
          )}
        </div>
        <div>
          <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgb(var(--muted))', marginBottom: 8 }}>Weekly check-in</div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} style={{ height: 20, borderBottom: '1px solid rgb(var(--line))' }} />
          ))}
        </div>
      </footer>
    </div>
  )
}

/* ───────────── Print portal: mounts the A4 frame into #print-root for @media print ───────────── */

function usePrintRoot() {
  const [el] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null
    let node = document.getElementById('print-root')
    if (!node) {
      node = document.createElement('div')
      node.id = 'print-root'
      document.body.appendChild(node)
    }
    return node
  })
  return el
}

export function PrintFrame({ grid, ...opts }: ExportOptions & { grid: MandalaGrid }) {
  const root = usePrintRoot()
  if (!root) return null
  return createPortal(<ExportCanvasFrame grid={grid} format="pdf" {...opts} />, root)
}

/** Off-screen, full-resolution frame used as the html-to-image capture source. */
export function OffscreenFrame(props: FrameProps) {
  return createPortal(
    <div aria-hidden style={{ position: 'fixed', left: -100000, top: 0, pointerEvents: 'none', zIndex: -1 }}>
      <ExportCanvasFrame {...props} />
    </div>,
    document.body,
  )
}
