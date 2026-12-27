import { useEffect, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { CellRef, ExportFormat, MandalaGrid, ThemeId } from '../types/grid'
import {
  filledCount,
  focusCount,
  getBlockCells,
  getCenterHubCells,
  getPillarBlockCells,
  POS_TO_IDX,
} from '../hooks/useMandalaStore'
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

/* ───────────── Pixel-exact export tile & sub-block renderers ───────────── */

function ExportTile({
  cell,
  fontSize,
  pad,
  opts,
  style,
}: {
  cell: CellRef
  fontSize: number
  pad: number
  opts: ExportOptions
  style?: React.CSSProperties
}) {
  const focus = opts.keepHighlights && cell.isFocus
  const dim = opts.keepHighlights && opts.dimOthers && cell.kind === 'habit' && !cell.isFocus
  const cls = [
    'export-tile',
    cell.kind === 'center' ? 'tile-center' : cell.kind === 'pillar' ? 'tile-pillar' : '',
    focus ? 'tile-focus' : '',
  ].join(' ')
  const display = cell.text.trim()
  return (
    <div
      className={cls}
      style={{
        fontSize,
        padding: pad,
        opacity: dim ? 0.3 : 1,
        fontWeight: cell.kind === 'habit' ? (focus ? 700 : 560) : cell.kind === 'pillar' ? 720 : 780,
        ...style,
      }}
    >
      <span className="tile-text" style={!display ? { opacity: 0.35 } : undefined}>
        {display || cell.placeholder}
      </span>
      {focus && (
        <span
          style={{
            position: 'absolute',
            top: Math.max(4, pad * 0.65),
            right: Math.max(4, pad * 0.65),
            width: Math.max(5, fontSize * 0.36),
            height: Math.max(5, fontSize * 0.36),
            borderRadius: 999,
            background: 'rgb(var(--accent))',
            boxShadow: '0 0 8px rgb(var(--accent) / var(--glow))',
          }}
        />
      )}
    </div>
  )
}

function ExportInnerBlock({
  anchor,
  items,
  blockSize,
  line,
  opts,
}: {
  anchor: CellRef
  items: CellRef[]
  blockSize: number
  line: number
  opts: ExportOptions
}) {
  const n = items.length
  const scale = n <= 3 ? 1.55 : n <= 4 ? 1.38 : n <= 6 ? 1.15 : 1
  const habitFs = blockSize * 0.043 * scale
  const anchorFs = blockSize * (anchor.kind === 'center' ? 0.052 : 0.046) * scale
  const pad = blockSize * 0.022 * Math.min(scale, 1.35)

  // Classic 3×3 Harada inner block
  if (n >= 7) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0, width: '100%', height: '100%' }}>
        {Array.from({ length: 9 }, (_, pos) => {
          if (pos === 4) return <ExportTile key={anchor.key} cell={anchor} fontSize={anchorFs} pad={pad} opts={opts} />
          const item = items[POS_TO_IDX[pos]]
          if (!item) return <div key={`empty-${pos}`} style={{ background: 'rgb(var(--cell))', opacity: 0.4 }} />
          return <ExportTile key={item.key} cell={item} fontSize={habitFs} pad={pad} opts={opts} />
        })}
      </div>
    )
  }

  // Exact 2×2 square for 3 items
  if (n === 3) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0, width: '100%', height: '100%' }}>
        <ExportTile cell={anchor} fontSize={anchorFs} pad={pad} opts={opts} />
        {items.map((c) => (
          <ExportTile key={c.key} cell={c} fontSize={habitFs} pad={pad} opts={opts} />
        ))}
      </div>
    )
  }

  // 4 items: Header + 2×2
  if (n === 4) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gridTemplateRows: '0.66fr 1fr 1fr', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0, width: '100%', height: '100%' }}>
        <ExportTile cell={anchor} fontSize={anchorFs} pad={pad} opts={opts} style={{ gridColumn: '1 / -1' }} />
        {items.map((c) => (
          <ExportTile key={c.key} cell={c} fontSize={habitFs} pad={pad} opts={opts} />
        ))}
      </div>
    )
  }

  // 5 or 6 items: Header + 3×2
  if (n === 5 || n === 6) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: '0.68fr 1fr 1fr', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0, width: '100%', height: '100%' }}>
        <ExportTile cell={anchor} fontSize={anchorFs} pad={pad} opts={opts} style={{ gridColumn: '1 / -1' }} />
        {items.map((c) => (
          <ExportTile key={c.key} cell={c} fontSize={habitFs} pad={pad} opts={opts} />
        ))}
        {n === 5 && <div style={{ background: 'rgb(var(--cell))', opacity: 0.4 }} />}
      </div>
    )
  }

  // 2 items: Header + 2×1
  if (n === 2) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gridTemplateRows: '0.72fr 1fr', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0, width: '100%', height: '100%' }}>
        <ExportTile cell={anchor} fontSize={anchorFs} pad={pad} opts={opts} style={{ gridColumn: '1 / -1' }} />
        {items.map((c) => (
          <ExportTile key={c.key} cell={c} fontSize={habitFs} pad={pad} opts={opts} />
        ))}
      </div>
    )
  }

  // 1 item: Header + 1×1
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gridTemplateRows: '0.72fr 1fr', gap: line, background: 'rgb(var(--line))', minWidth: 0, minHeight: 0, width: '100%', height: '100%' }}>
      <ExportTile cell={anchor} fontSize={anchorFs} pad={pad} opts={opts} />
      {items.map((c) => (
        <ExportTile key={c.key} cell={c} fontSize={habitFs} pad={pad} opts={opts} />
      ))}
    </div>
  )
}

export function ExportGrid({ grid, size, opts }: { grid: MandalaGrid; size: number; opts: ExportOptions }) {
  const P = grid.activePillarCount
  const H = grid.habitsPerPillar
  const blockGap = Math.max(2, Math.round(size * 0.0042))
  const line = Math.max(0.75, +(size * 0.0014).toFixed(2))
  const radius = size * 0.012

  // 1. Classic 3×3 outer Mandala (7 or 8 pillars)
  if (P >= 7) {
    const blockSize = (size - blockGap * 3) / 3
    return (
      <div
        style={{
          width: size,
          height: size,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'repeat(3, 1fr)',
          gap: blockGap,
          padding: blockGap * 0.5,
          background: 'rgb(var(--block))',
          borderRadius: radius,
          overflow: 'hidden',
        }}
      >
        {Array.from({ length: 9 }, (_, b) => {
          if (b === 4) {
            const { center, pillars } = getCenterHubCells(grid)
            return P === 8 ? (
              <div key={b} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: line, background: 'rgb(var(--line))' }}>
                {getBlockCells(grid, 4).map((c) => (
                  <ExportTile
                    key={c.key}
                    cell={c}
                    fontSize={c.kind === 'center' ? size * 0.0175 : size * 0.0145}
                    pad={size * 0.0065}
                    opts={opts}
                  />
                ))}
              </div>
            ) : (
              <ExportInnerBlock key={b} anchor={center} items={pillars} blockSize={blockSize} line={line} opts={opts} />
            )
          }
          const pIdx = POS_TO_IDX[b]
          if (pIdx >= P) return <div key={b} style={{ background: 'rgb(var(--cell))', opacity: 0.35 }} />
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          return H === 8 ? (
            <div key={b} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: line, background: 'rgb(var(--line))' }}>
              {getBlockCells(grid, b).map((c) => (
                <ExportTile
                  key={c.key}
                  cell={c}
                  fontSize={c.kind === 'pillar' ? size * 0.0145 : size * 0.0138}
                  pad={size * 0.0065}
                  opts={opts}
                />
              ))}
            </div>
          ) : (
            <ExportInnerBlock key={b} anchor={header} items={habits} blockSize={blockSize} line={line} opts={opts} />
          )
        })}
      </div>
    )
  }

  // 2. Exact 2×2 square Mandala for 3 pillars (Lite 3×3 = 4×4 square)
  if (P === 3) {
    const { center, pillars } = getCenterHubCells(grid)
    const blockSize = (size - blockGap * 2) / 2
    return (
      <div
        style={{
          width: size,
          height: size,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gridTemplateRows: 'repeat(2, 1fr)',
          gap: blockGap,
          padding: blockGap * 0.5,
          background: 'rgb(var(--block))',
          borderRadius: radius,
          overflow: 'hidden',
        }}
      >
        <ExportInnerBlock anchor={center} items={pillars} blockSize={blockSize} line={line} opts={opts} />
        {Array.from({ length: 3 }, (_, pIdx) => {
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          return <ExportInnerBlock key={pIdx} anchor={header} items={habits} blockSize={blockSize} line={line} opts={opts} />
        })}
      </div>
    )
  }

  // 3. Exact 3×2 Mandala for 5 pillars (Center Hub + 5 Pillar blocks = 6 cells)
  if (P === 5) {
    const { center, pillars } = getCenterHubCells(grid)
    const width = size
    const height = Math.round(size * 0.72)
    const blockSize = (width - blockGap * 3) / 3
    return (
      <div
        style={{
          width,
          height,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'repeat(2, 1fr)',
          gap: blockGap,
          padding: blockGap * 0.5,
          background: 'rgb(var(--block))',
          borderRadius: radius,
          overflow: 'hidden',
        }}
      >
        <ExportInnerBlock anchor={center} items={pillars} blockSize={blockSize} line={line} opts={opts} />
        {Array.from({ length: 5 }, (_, pIdx) => {
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          return <ExportInnerBlock key={pIdx} anchor={header} items={habits} blockSize={blockSize} line={line} opts={opts} />
        })}
      </div>
    )
  }

  // 4. Top Hub Strip + Balanced Pillar Grid for 1, 2, 4 (Balanced), and 6 (Focused)
  const { center, pillars } = getCenterHubCells(grid)
  const cols = P === 1 ? 1 : P === 6 ? 3 : 2
  const rows = P <= 2 ? 1 : 2
  const hubHeight = Math.round(size * (P === 6 ? 0.16 : 0.145))
  const gridHeight = Math.round(size * (P <= 2 ? 0.56 : P === 6 ? 0.68 : 0.82))
  const blockSize = (size - blockGap * (cols + 1)) / cols

  return (
    <div
      style={{
        width: size,
        display: 'flex',
        flexDirection: 'column',
        gap: blockGap,
        padding: blockGap * 0.5,
        background: 'rgb(var(--block))',
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      {/* Hub Strip */}
      <div style={{ height: hubHeight, display: 'grid', gridTemplateColumns: '1.2fr 2.2fr', gap: line, background: 'rgb(var(--line))' }}>
        <ExportTile cell={center} fontSize={size * 0.024} pad={size * 0.014} opts={opts} />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: P === 1 ? '1fr' : P === 2 ? 'repeat(2, 1fr)' : P === 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
            gap: line,
            background: 'rgb(var(--line))',
          }}
        >
          {pillars.map((c) => (
            <ExportTile key={c.key} cell={c} fontSize={size * (P === 6 ? 0.017 : 0.019)} pad={size * 0.008} opts={opts} />
          ))}
        </div>
      </div>

      {/* Balanced Pillar Grid */}
      <div
        style={{
          height: gridHeight,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows: `repeat(${rows}, 1fr)`,
          gap: blockGap,
          background: 'rgb(var(--block))',
        }}
      >
        {Array.from({ length: P }, (_, pIdx) => {
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          return <ExportInnerBlock key={pIdx} anchor={header} items={habits} blockSize={blockSize} line={line} opts={opts} />
        })}
      </div>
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

  if (format === 'phone') {
    const gridSize = 1050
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
    const gridSize = grid.activePillarCount >= 7 ? 1000 : grid.activePillarCount === 6 || grid.activePillarCount === 5 ? 1140 : 960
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
  const focusList: string[] = []
  for (let p = 0; p < grid.activePillarCount; p++) {
    for (let h = 0; h < grid.habitsPerPillar; h++) {
      const hb = grid.pillars[p].habits[h]
      if (hb.isFocus && hb.text.trim()) focusList.push(hb.text)
    }
  }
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
          <div style={{ fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
            Mandala · {grid.activePillarCount}×{grid.habitsPerPillar}
          </div>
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
  useEffect(() => {
    /* keep #print-root attached for print media */
  }, [])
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
