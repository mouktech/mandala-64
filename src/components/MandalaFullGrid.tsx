import { motion } from 'framer-motion'
import { Maximize2 } from 'lucide-react'
import type { CellRef, MandalaGrid } from '../types/grid'
import {
  getCenterHubCells,
  getPillarBlockCells,
  IDX_TO_POS,
  slotToPillarIndex,
} from '../hooks/useMandalaStore'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  grid: MandalaGrid
  controller: TileController
  /** 'edit' = desktop/mobile direct cell interaction; 'navigate' = tablet Bird's-Eye (tap a block to zoom). */
  interaction: 'edit' | 'navigate'
  activeBlock?: number
  onZoomBlock: (block: number) => void
  className?: string
}

/** Quiet, minimal geometric spacer cell used inside partially-filled mini-blocks. */
function QuietCell() {
  return (
    <div className="flex items-center justify-center bg-surface" aria-hidden>
      <span className="h-1 w-1 rounded-full bg-block/25" />
    </div>
  )
}

/** Open transparent slot for unused outer corners in partial Mandala layouts (zero grey or dashed boxes). */
function QuietOuterSlot() {
  return <div data-quiet-slot="true" aria-hidden className="pointer-events-none aspect-square" />
}

/** Center Hub inner block: compact 2×2 for 1–3 pillars; symmetrical 3×3 for 4–8 pillars. */
function CenterHubInner({
  grid,
  controller,
  interactive,
  compact,
}: {
  grid: MandalaGrid
  controller: TileController
  interactive: boolean
  compact: boolean
}) {
  const { center, pillars } = getCenterHubCells(grid)
  const P = grid.activePillarCount

  if (compact) {
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-px bg-line">
        <HabitTile cell={center} size="md" controller={controller} interactive={interactive} />
        {pillars.map((cell) => (
          <HabitTile key={cell.key} cell={cell} size="md" controller={controller} interactive={interactive} />
        ))}
        {Array.from({ length: Math.max(0, 3 - pillars.length) }, (_, i) => (
          <QuietCell key={`hub-c-${i}`} />
        ))}
      </div>
    )
  }

  return (
    <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-px bg-line">
      {Array.from({ length: 9 }, (_, slot) => {
        if (slot === 4) {
          return <HabitTile key={center.key} cell={center} size="sm" controller={controller} interactive={interactive} />
        }
        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx === -1) return <QuietCell key={`hub-empty-${slot}`} />
        const cell = pillars[pIdx]
        return <HabitTile key={cell.key} cell={cell} size="sm" controller={controller} interactive={interactive} />
      })}
    </div>
  )
}

/**
 * Pillar mini-block:
 * - 2–3 habits → balanced 2×2 square (Pillar anchor at top-left)
 * - 4–5 habits → balanced 2×3 mini-block (Pillar anchor at top-left)
 * - 6–8 habits → classic 3×3 Harada mini-block (Pillar anchor dead-center at slot 4)
 */
function PillarInner({
  header,
  habits,
  controller,
  interactive,
  largeCells = false,
}: {
  header: CellRef
  habits: CellRef[]
  controller: TileController
  interactive: boolean
  largeCells?: boolean
}) {
  const H = habits.length
  const tileSize = largeCells ? 'md' : 'sm'

  if (H >= 6) {
    return (
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-px bg-line">
        {Array.from({ length: 9 }, (_, slot) => {
          if (slot === 4) {
            return <HabitTile key={header.key} cell={header} size={tileSize} controller={controller} interactive={interactive} />
          }
          const hIdx = slotToPillarIndex(H, slot)
          if (hIdx === -1) return <QuietCell key={`h-empty-${slot}`} />
          return <HabitTile key={habits[hIdx].key} cell={habits[hIdx]} size={tileSize} controller={controller} interactive={interactive} />
        })}
      </div>
    )
  }

  if (H >= 4) {
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-3 gap-px bg-line">
        <HabitTile cell={header} size="md" controller={controller} interactive={interactive} />
        {habits.map((c) => (
          <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
        ))}
        {H === 4 && <QuietCell />}
      </div>
    )
  }

  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-px bg-line">
      <HabitTile cell={header} size="md" controller={controller} interactive={interactive} />
      {habits.map((c) => (
        <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
      ))}
      {H === 2 && <QuietCell />}
    </div>
  )
}

export function MandalaFullGrid({
  grid,
  controller,
  interaction,
  activeBlock,
  onZoomBlock,
  className = '',
}: Props) {
  const P = grid.activePillarCount
  const H = grid.habitsPerPillar
  const isEdit = interaction === 'edit'
  const isPartial = P !== 3 && P !== 8

  const sizeStyle = isEdit
    ? {
        width: 'min(calc(100dvh - 180px), calc(100vw - 32px), 720px)',
        height: 'min(calc(100dvh - 180px), calc(100vw - 32px), 720px)',
      }
    : {
        width: 'min(calc(100vw - 24px), calc(100dvh - 240px), 620px)',
        height: 'min(calc(100vw - 24px), calc(100dvh - 240px), 620px)',
      }

  const blockFrameClass = isPartial
    ? 'overflow-hidden rounded-[9px] border border-block/80 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.45)]'
    : ''

  const wrapBlock = (blockId: number, label: string, content: React.ReactNode) => {
    if (!isEdit) {
      const isActive = activeBlock === blockId
      return (
        <motion.button
          key={`block-${blockId}`}
          type="button"
          whileTap={{ scale: 0.975 }}
          onClick={() => onZoomBlock(blockId)}
          aria-label={`Zoom into ${label}`}
          className={`relative block aspect-square min-h-0 min-w-0 overflow-hidden text-left ${blockFrameClass}`}
        >
          {content}
          {isActive && (
            <span className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_0_2px_rgb(var(--accent))]" />
          )}
        </motion.button>
      )
    }
    return (
      <div key={`block-${blockId}`} className={`group/block relative aspect-square min-h-0 min-w-0 ${blockFrameClass}`}>
        {content}
        {/* Positioned bottom-right so it NEVER collides with top-right Star buttons */}
        <button
          type="button"
          data-expand-block={blockId}
          onClick={(e) => {
            e.stopPropagation()
            onZoomBlock(blockId)
          }}
          title={`Open “${label}” in Focus view`}
          aria-label={`Open ${label} in Focus view`}
          className="absolute bottom-1.5 right-1.5 z-20 hidden h-6 w-6 place-items-center rounded-md border border-line bg-raised/95 text-muted opacity-0 shadow-lg backdrop-blur transition-all duration-150 hover:border-block hover:text-ink focus-visible:opacity-100 group-hover/block:opacity-100 lg:grid"
        >
          <Maximize2 className="h-3 w-3" strokeWidth={2.25} />
        </button>
      </div>
    )
  }

  /* ── Balanced 2×2 outer grid for 1–3 pillars ── */
  if (P <= 3) {
    return (
      <div
        data-mandala-grid="2x2"
        className={`cq grid aspect-square grid-cols-2 grid-rows-2 ${
          isPartial
            ? 'gap-2 sm:gap-2.5'
            : 'gap-[2.5px] overflow-hidden rounded-[12px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px]'
        } ${className}`}
        style={sizeStyle}
        role="grid"
        aria-label={`Mandala chart, ${P} pillar${P === 1 ? '' : 's'} by ${H} habits`}
      >
        {wrapBlock(4, 'Core goal', <CenterHubInner grid={grid} controller={controller} interactive={isEdit} compact />)}

        {Array.from({ length: P }, (_, pIdx) => {
          const blockId = IDX_TO_POS[pIdx]
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
          return wrapBlock(
            blockId,
            label,
            <PillarInner header={header} habits={habits} controller={controller} interactive={isEdit} largeCells />,
          )
        })}

        {Array.from({ length: Math.max(0, 3 - P) }, (_, idx) => (
          <QuietOuterSlot key={`quiet-2x2-${idx}`} />
        ))}
      </div>
    )
  }

  /* ── Symmetrical 3×3 outer Mandala for 4–8 pillars (Center Hub dead-center at slot 4) ── */
  return (
    <div
      data-mandala-grid="3x3"
      className={`cq grid aspect-square grid-cols-3 grid-rows-3 ${
        isPartial
          ? 'gap-1.5 sm:gap-2'
          : 'gap-[2px] overflow-hidden rounded-[10px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px]'
      } ${className}`}
      style={sizeStyle}
      role="grid"
      aria-label={`Mandala chart, ${P} pillars by ${H} habits`}
    >
      {Array.from({ length: 9 }, (_, slot) => {
        if (slot === 4) {
          return wrapBlock(4, 'Core goal', <CenterHubInner grid={grid} controller={controller} interactive={isEdit} compact={false} />)
        }

        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx === -1) {
          return <QuietOuterSlot key={`spacer-${slot}`} />
        }

        const blockId = IDX_TO_POS[pIdx]
        const { header, habits } = getPillarBlockCells(grid, pIdx)
        const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
        return wrapBlock(blockId, label, <PillarInner header={header} habits={habits} controller={controller} interactive={isEdit} />)
      })}
    </div>
  )
}
