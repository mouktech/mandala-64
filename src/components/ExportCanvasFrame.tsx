import { useEffect, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { CellRef, ExportFormat, MandalaGrid, ThemeId } from '../types/grid'
import { CURATED_QUOTES, type EmptySlotFill } from '../data/quotes'
import {
  filledCount,
  focusCount,
  getCenterHubCells,
  getPillarBlockCells,
  slotToPillarIndex,
} from '../hooks/useMandalaStore'
import { EXPORT_SPECS } from '../utils/exportCanvas'

export type PhoneLayout = 'full' | 'focus' | 'pillar'

export interface ExportOptions {
  theme: ThemeId
  keepHighlights: boolean
  dimOthers: boolean
  subtitle: string | null
  emptySlotFill: EmptySlotFill
  quoteIndex: number
  customNote: string
  phoneLayout?: PhoneLayout
  selectedPillarIndex?: number
}

interface FrameProps extends ExportOptions {
  grid: MandalaGrid
  format: ExportFormat
  ref?: Ref<HTMLDivElement>
}

/* ───────────── Pixel-exact export tiles ───────────── */

function ExportQuietCell() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgb(var(--surface))',
      }}
    >
      <span style={{ width: 4, height: 4, borderRadius: 99, background: 'rgb(var(--block) / 0.25)' }} />
    </div>
  )
}

function ExportTile({
  cell,
  fontSize,
  pad,
  opts,
}: {
  cell: CellRef
  fontSize: number
  pad: number
  opts: ExportOptions
}) {
  const display = cell.text.trim()
  const focus = opts.keepHighlights && cell.isFocus && display.length > 0
  const dim = opts.keepHighlights && opts.dimOthers && cell.kind === 'habit' && !focus
  const cls = [
    'export-tile',
    cell.kind === 'center' ? 'tile-center' : cell.kind === 'pillar' ? 'tile-pillar' : '',
    focus ? 'tile-focus' : '',
  ].join(' ')
  return (
    <div
      className={cls}
      style={{
        fontSize,
        padding: pad,
        opacity: dim ? 0.3 : 1,
        fontWeight: cell.kind === 'habit' ? (focus ? 700 : 560) : cell.kind === 'pillar' ? 720 : 780,
      }}
    >
      {display ? (
        <span className="tile-text">{display}</span>
      ) : cell.kind !== 'habit' ? (
        <span className="tile-text" style={{ opacity: 0.45 }}>
          {cell.placeholder}
        </span>
      ) : null}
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

/* ───────────── Tasteful unused outer slots (never "+ Add Pillar" in export/print) ───────────── */

function ExportPatternCard({ blockSize }: { blockSize: number }) {
  const dot = Math.max(2.5, blockSize * 0.014)
  const gap = Math.max(10, blockSize * 0.08)
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'rgb(var(--surface))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap }}>
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            style={{
              width: dot,
              height: dot,
              borderRadius: 99,
              background: i === 4 ? 'rgb(var(--accent) / 0.45)' : 'rgb(var(--block) / 0.28)',
            }}
          />
        ))}
      </div>
    </div>
  )
}

function ExportQuoteCard({ text, label, blockSize }: { text: string; label: string; blockSize: number }) {
  const pad = Math.round(blockSize * 0.11)
  const quoteFs = Math.max(11, blockSize * (text.length > 68 ? 0.074 : 0.088))
  const eyebrowFs = Math.max(7.5, blockSize * 0.036)
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'rgb(var(--surface))',
        padding: pad,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: Math.max(8, blockSize * 0.055),
      }}
    >
      <span
        style={{
          width: Math.max(18, blockSize * 0.11),
          height: Math.max(2, blockSize * 0.008),
          borderRadius: 99,
          background: 'rgb(var(--accent) / 0.75)',
        }}
      />
      <p
        style={{
          margin: 0,
          fontFamily: '"Instrument Serif", Georgia, serif',
          fontStyle: 'italic',
          fontSize: quoteFs,
          lineHeight: 1.24,
          color: 'rgb(var(--ink))',
          overflowWrap: 'break-word',
        }}
      >
        “{text}”
      </p>
      <span
        style={{
          fontSize: eyebrowFs,
          fontWeight: 700,
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
          color: 'rgb(var(--muted))',
        }}
      >
        {label}
      </span>
    </div>
  )
}

function ExportSealCard({ grid, subtitle, blockSize }: { grid: MandalaGrid; subtitle: string | null; blockSize: number }) {
  const P = grid.activePillarCount
  const H = grid.habitsPerPillar
  const cell = Math.max(5, blockSize * 0.038)
  const gap = Math.max(2, blockSize * 0.014)
  const titleFs = Math.max(9, blockSize * 0.055)
  const metaFs = Math.max(7.5, blockSize * 0.036)
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'rgb(var(--surface))',
        padding: Math.round(blockSize * 0.1),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: Math.max(8, blockSize * 0.06),
      }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap }}>
        {Array.from({ length: 9 }, (_, i) => {
          const active = i === 4 || slotToPillarIndex(P, i) !== -1
          return (
            <span
              key={i}
              style={{
                width: cell,
                height: cell,
                borderRadius: Math.max(1.5, cell * 0.25),
                background: i === 4 ? 'rgb(var(--accent))' : active ? 'rgb(var(--ink) / 0.45)' : 'rgb(var(--block) / 0.18)',
              }}
            />
          )
        })}
      </div>
      <div>
        <div
          style={{
            fontFamily: '"Instrument Serif", Georgia, serif',
            fontSize: titleFs,
            lineHeight: 1.15,
            color: 'rgb(var(--ink))',
          }}
        >
          {subtitle || 'Mandala System'}
        </div>
        <div
          style={{
            marginTop: Math.max(3, blockSize * 0.018),
            fontSize: metaFs,
            fontWeight: 700,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'rgb(var(--muted))',
          }}
        >
          {P} Pillars · {P * H} Habits
        </div>
      </div>
    </div>
  )
}

/** Symmetrical role assignment for unused outer slots in export/print. */
function getUnusedSlotRole(pillarCount: number, slot: number, fill: EmptySlotFill): 'quote' | 'seal' | 'pattern' {
  if (fill === 'pattern') return 'pattern'
  if (pillarCount === 7 && slot === 8) return 'quote'
  if (pillarCount === 6) {
    if (slot === 3) return 'quote'
    if (slot === 5) return 'seal'
  }
  if (pillarCount === 5 && slot === 7) return 'quote'
  if (pillarCount === 4) {
    if (slot === 8) return 'quote'
    if (slot === 0) return 'seal'
  }
  if (pillarCount === 3 && slot === 7) return 'quote'
  if (pillarCount === 2) {
    if (slot === 7) return 'quote'
    if (slot === 1) return 'seal'
  }
  if (pillarCount === 1 && slot === 7) return 'quote'
  return 'pattern'
}

/* ───────────── Inner block renderers ───────────── */

function ExportCenterHub({
  grid,
  blockSize,
  line,
  opts,
}: {
  grid: MandalaGrid
  blockSize: number
  line: number
  opts: ExportOptions
}) {
  const { center, pillars } = getCenterHubCells(grid)
  const P = grid.activePillarCount
  const pad = blockSize * 0.022
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gridTemplateRows: 'repeat(3, 1fr)',
        gap: line,
        background: 'rgb(var(--line))',
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
      }}
    >
      {Array.from({ length: 9 }, (_, slot) => {
        if (slot === 4) {
          return <ExportTile key={center.key} cell={center} fontSize={blockSize * 0.054} pad={pad} opts={opts} />
        }
        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx === -1) return <ExportQuietCell key={`hub-q-${slot}`} />
        return <ExportTile key={pillars[pIdx].key} cell={pillars[pIdx]} fontSize={blockSize * 0.044} pad={pad} opts={opts} />
      })}
    </div>
  )
}

function ExportPillarBlock({
  header,
  habits,
  blockSize,
  line,
  opts,
}: {
  header: CellRef
  habits: CellRef[]
  blockSize: number
  line: number
  opts: ExportOptions
}) {
  const H = habits.length

  // 6–8 habits: 3×3 Harada mini-block with Pillar Title dead-center
  if (H >= 6) {
    const pad = blockSize * 0.022
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'repeat(3, 1fr)',
          gap: line,
          background: 'rgb(var(--line))',
          width: '100%',
          height: '100%',
        }}
      >
        {Array.from({ length: 9 }, (_, slot) => {
          if (slot === 4) {
            return <ExportTile key={header.key} cell={header} fontSize={blockSize * 0.045} pad={pad} opts={opts} />
          }
          const hIdx = slotToPillarIndex(H, slot)
          if (hIdx === -1) return <ExportQuietCell key={`p-q-${slot}`} />
          return <ExportTile key={habits[hIdx].key} cell={habits[hIdx]} fontSize={blockSize * 0.042} pad={pad} opts={opts} />
        })}
      </div>
    )
  }

  // 4–5 habits: balanced 2×3 mini-block
  if (H >= 4) {
    const pad = blockSize * 0.032
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gridTemplateRows: 'repeat(3, 1fr)',
          gap: line,
          background: 'rgb(var(--line))',
          width: '100%',
          height: '100%',
        }}
      >
        <ExportTile cell={header} fontSize={blockSize * 0.056} pad={pad} opts={opts} />
        {habits.map((c) => (
          <ExportTile key={c.key} cell={c} fontSize={blockSize * 0.052} pad={pad} opts={opts} />
        ))}
        {H === 4 && <ExportQuietCell />}
      </div>
    )
  }

  // 2–3 habits: balanced 2×2 square mini-block
  const pad = blockSize * 0.04
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gridTemplateRows: 'repeat(2, 1fr)',
        gap: line,
        background: 'rgb(var(--line))',
        width: '100%',
        height: '100%',
      }}
    >
      <ExportTile cell={header} fontSize={blockSize * 0.064} pad={pad} opts={opts} />
      {habits.map((c) => (
        <ExportTile key={c.key} cell={c} fontSize={blockSize * 0.058} pad={pad} opts={opts} />
      ))}
      {H === 2 && <ExportQuietCell />}
    </div>
  )
}

/* ───────────── Always-3×3 Symmetrical Mandala ExportGrid ───────────── */

export function ExportGrid({ grid, size, opts }: { grid: MandalaGrid; size: number; opts: ExportOptions }) {
  const P = grid.activePillarCount
  const blockGap = Math.max(2, Math.round(size * 0.0042))
  const line = Math.max(0.75, +(size * 0.0014).toFixed(2))
  const radius = size * 0.012
  const blockSize = (size - blockGap * 3) / 3

  const quoteText =
    opts.emptySlotFill === 'note'
      ? opts.customNote.trim() || 'Stay focused on what matters most today.'
      : CURATED_QUOTES[opts.quoteIndex % CURATED_QUOTES.length]
  const quoteLabel = opts.emptySlotFill === 'note' ? 'Intention' : 'Daily Mantra'

  return (
    <div
      data-export-mandala="3x3"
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
      {Array.from({ length: 9 }, (_, slot) => {
        if (slot === 4) {
          return <ExportCenterHub key="center" grid={grid} blockSize={blockSize} line={line} opts={opts} />
        }

        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx === -1) {
          const role = getUnusedSlotRole(P, slot, opts.emptySlotFill)
          if (role === 'quote') {
            return <ExportQuoteCard key={`quote-${slot}`} text={quoteText} label={quoteLabel} blockSize={blockSize} />
          }
          if (role === 'seal') {
            return <ExportSealCard key={`seal-${slot}`} grid={grid} subtitle={opts.subtitle} blockSize={blockSize} />
          }
          return <ExportPatternCard key={`pat-${slot}`} blockSize={blockSize} />
        }

        const { header, habits } = getPillarBlockCells(grid, pIdx)
        return <ExportPillarBlock key={`p-${pIdx}`} header={header} habits={habits} blockSize={blockSize} line={line} opts={opts} />
      })}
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

/* ───────────── Readable Phone Lock Screen Layouts (1170 × 2532) ───────────── */

function PhoneFocusOnlyFrame({ grid, opts, width, height }: { grid: MandalaGrid; opts: ExportOptions; width: number; height: number }) {
  const starred: { text: string; pillar: string }[] = []
  for (let p = 0; p < grid.activePillarCount; p++) {
    const pillarTitle = grid.pillars[p].title.trim() || `Pillar ${p + 1}`
    for (let h = 0; h < grid.habitsPerPillar; h++) {
      const hb = grid.pillars[p].habits[h]
      const text = hb.text.trim()
      if (hb.isFocus && text.length > 0) {
        starred.push({
          text,
          pillar: pillarTitle,
        })
      }
    }
  }

  const goalText = grid.centerGoal.trim() || grid.title
  const useTwoCols = starred.length >= 8
  const visible = starred.slice(0, 14)
  const overflow = starred.length - visible.length
  const habitFont = useTwoCols ? 42 : starred.length <= 4 ? 54 : starred.length <= 6 ? 48 : 44
  const pillarFont = useTwoCols ? 23 : 26
  const cardPad = useTwoCols ? '30px 28px' : starred.length <= 4 ? '40px 44px' : '32px 40px'
  const isCompact = visible.length <= 3

  return (
    <div
      data-phone-layout="focus"
      data-centered={isCompact ? 'true' : undefined}
      style={{
        position: 'absolute',
        top: Math.round(height * 0.3),
        left: 0,
        right: 0,
        bottom: 96,
        padding: isCompact ? '0 88px 64px' : '0 88px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: isCompact ? 'center' : 'flex-start',
        width,
        boxSizing: 'border-box',
      }}
    >
      {/* Header: optional subtitle + large Core Goal */}
      <div style={{ textAlign: 'center', maxWidth: 960, marginBottom: isCompact ? 64 : 56 }}>
        {opts.subtitle && (
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: '0.34em',
              textTransform: 'uppercase',
              color: 'rgb(var(--accent))',
              marginBottom: 20,
            }}
          >
            {opts.subtitle}
          </div>
        )}
        <div
          style={{
            fontFamily: '"Instrument Serif", Georgia, serif',
            fontSize: goalText.length > 34 ? 72 : 84,
            lineHeight: 1.06,
            letterSpacing: '-0.015em',
            color: 'rgb(var(--ink))',
          }}
        >
          {goalText}
        </div>
        <div
          style={{
            width: 84,
            height: 5,
            borderRadius: 99,
            background: 'rgb(var(--accent))',
            margin: '32px auto 0',
            boxShadow: '0 0 24px rgb(var(--accent) / var(--glow))',
          }}
        />
      </div>

      {/* Starred focus habits list or clean empty-state preview */}
      {visible.length === 0 ? (
        <div
          style={{
            width: '100%',
            marginTop: 40,
            padding: '72px 60px',
            borderRadius: 28,
            border: '2px solid rgb(var(--line))',
            background: 'rgb(var(--cell))',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 44, fontWeight: 700, color: 'rgb(var(--ink))', marginBottom: 20 }}>
            No focus habits starred yet
          </div>
          <div style={{ fontSize: 30, lineHeight: 1.45, color: 'rgb(var(--muted))' }}>
            Star your top habits directly on their tiles to feature them here in large, glanceable lock-screen typography.
          </div>
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: useTwoCols ? 'repeat(2, minmax(0, 1fr))' : '1fr',
            gap: useTwoCols ? 22 : starred.length <= 5 ? 26 : 20,
          }}
        >
          {visible.map((item, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: useTwoCols ? 20 : 28,
                padding: cardPad,
                borderRadius: 24,
                background: 'rgb(var(--cell))',
                border: '2px solid rgb(var(--line))',
                boxShadow: '0 14px 36px -22px rgb(0 0 0 / 0.45)',
              }}
            >
              <span
                style={{
                  width: useTwoCols ? 16 : 20,
                  height: useTwoCols ? 16 : 20,
                  borderRadius: 999,
                  background: 'rgb(var(--accent))',
                  boxShadow: '0 0 18px rgb(var(--accent) / var(--glow))',
                  flexShrink: 0,
                }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: habitFont,
                    fontWeight: 700,
                    lineHeight: 1.18,
                    letterSpacing: '-0.015em',
                    color: 'rgb(var(--ink))',
                    overflowWrap: 'break-word',
                  }}
                >
                  {item.text}
                </div>
                <div
                  style={{
                    marginTop: 8,
                    fontSize: pillarFont,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: 'rgb(var(--muted))',
                  }}
                >
                  {item.pillar}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {overflow > 0 && (
        <div
          style={{
            marginTop: 28,
            fontSize: 24,
            fontWeight: 600,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: 'rgb(var(--muted))',
          }}
        >
          +{overflow} more focus habit{overflow === 1 ? '' : 's'}
        </div>
      )}
    </div>
  )
}

function PhoneSinglePillarFrame({ grid, opts, width, height }: { grid: MandalaGrid; opts: ExportOptions; width: number; height: number }) {
  const safeIdx = Math.max(0, Math.min(grid.activePillarCount - 1, opts.selectedPillarIndex ?? 0))
  const pillar = grid.pillars[safeIdx]
  const pillarTitle = pillar.title.trim() || `Pillar ${safeIdx + 1}`
  const goalLabel = grid.centerGoal.trim() || grid.title
  const habits = pillar.habits.slice(0, grid.habitsPerPillar).filter((hb) => hb.text.trim().length > 0)
  const count = habits.length
  const habitFont = count <= 4 ? 54 : count <= 6 ? 48 : 44
  const rowPad = count <= 4 ? '44px 44px' : count <= 6 ? '34px 42px' : '26px 40px'
  const rowGap = count <= 5 ? 24 : 18
  const isCompact = count <= 3

  return (
    <div
      data-phone-layout="pillar"
      style={{
        position: 'absolute',
        top: Math.round(height * 0.3),
        left: 0,
        right: 0,
        bottom: 96,
        padding: isCompact ? '0 88px 64px' : '0 88px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: isCompact ? 'center' : 'flex-start',
        width,
        boxSizing: 'border-box',
      }}
    >
      {/* Header: Core Goal + optional subtitle, then large Pillar Title */}
      <div style={{ textAlign: 'center', maxWidth: 960, marginBottom: 52 }}>
        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: '0.24em',
            textTransform: 'uppercase',
            color: 'rgb(var(--muted))',
            marginBottom: 16,
          }}
        >
          {opts.subtitle ? `${goalLabel}  ·  ${opts.subtitle}` : goalLabel}
        </div>
        <div
          style={{
            fontFamily: '"Instrument Serif", Georgia, serif',
            fontSize: 92,
            lineHeight: 1.04,
            letterSpacing: '-0.015em',
            color: 'rgb(var(--accent))',
          }}
        >
          {pillarTitle}
        </div>
        <div
          style={{
            width: 84,
            height: 5,
            borderRadius: 99,
            background: 'rgb(var(--accent) / 0.7)',
            margin: '28px auto 0',
          }}
        />
      </div>

      {/* Crisp, full-width habit rows (empty habits filtered out) */}
      {habits.length === 0 ? (
        <div
          style={{
            width: '100%',
            padding: '72px 60px',
            borderRadius: 28,
            border: '2px solid rgb(var(--line))',
            background: 'rgb(var(--cell))',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 42, fontWeight: 700, color: 'rgb(var(--ink))', marginBottom: 18 }}>
            No habits in this pillar yet
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.45, color: 'rgb(var(--muted))' }}>
            Add habits to “{pillarTitle}” to showcase them here.
          </div>
        </div>
      ) : (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: rowGap }}>
          {habits.map((hb, i) => {
            const text = hb.text.trim()
            const isFocus = opts.keepHighlights && hb.isFocus && text.length > 0
            const isDim = opts.keepHighlights && opts.dimOthers && !isFocus
            return (
              <div
                key={hb.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 32,
                  padding: rowPad,
                  borderRadius: 24,
                  background: isFocus ? 'rgb(var(--accent) / var(--tint))' : 'rgb(var(--cell))',
                  border: isFocus ? '2.5px solid rgb(var(--accent))' : '2px solid rgb(var(--line))',
                  boxShadow: isFocus
                    ? '0 0 28px rgb(var(--accent) / calc(var(--glow) * 0.75))'
                    : '0 12px 30px -20px rgb(0 0 0 / 0.4)',
                  opacity: isDim ? 0.32 : 1,
                }}
              >
                <span
                  style={{
                    fontSize: 28,
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    color: isFocus ? 'rgb(var(--accent))' : 'rgb(var(--muted))',
                    width: 44,
                    textAlign: 'right',
                    flexShrink: 0,
                  }}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: habitFont,
                    fontWeight: isFocus ? 750 : 650,
                    lineHeight: 1.18,
                    letterSpacing: '-0.015em',
                    color: 'rgb(var(--ink))',
                    overflowWrap: 'break-word',
                  }}
                >
                  {text}
                </div>
                {isFocus && (
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 999,
                      background: 'rgb(var(--accent))',
                      boxShadow: '0 0 16px rgb(var(--accent) / var(--glow))',
                      flexShrink: 0,
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ExportCanvasFrame({ grid, format, ref, ...opts }: FrameProps) {
  const { width, height } = EXPORT_SPECS[format]

  if (format === 'phone') {
    const layout = opts.phoneLayout ?? 'full'
    if (layout === 'focus') {
      return (
        <div ref={ref} data-theme={opts.theme} style={baseFrame(width, height)}>
          <PhoneFocusOnlyFrame grid={grid} opts={opts} width={width} height={height} />
        </div>
      )
    }
    if (layout === 'pillar') {
      return (
        <div ref={ref} data-theme={opts.theme} style={baseFrame(width, height)}>
          <PhoneSinglePillarFrame grid={grid} opts={opts} width={width} height={height} />
        </div>
      )
    }
    const gridSize = 1050
    return (
      <div ref={ref} data-theme={opts.theme} style={baseFrame(width, height)}>
        {/* ~26% top safe area keeps the lock-screen clock clear of the grid */}
        <div
          data-phone-layout="full"
          style={{ position: 'absolute', top: Math.round(height * 0.26), left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}
        >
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
    const gridSize = 1000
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
            {filled}/{total} habits · {focusCount(grid)} focus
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
