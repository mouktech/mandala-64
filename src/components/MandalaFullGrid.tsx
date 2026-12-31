import { motion } from 'framer-motion'
import { Maximize2, Plus } from 'lucide-react'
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
  /** 'edit' = desktop inline editing; 'navigate' = mobile Bird's-Eye (tap a block to zoom). */
  interaction: 'edit' | 'navigate'
  activeBlock?: number
  onZoomBlock: (block: number) => void
  onAddPillar?: () => void
  className?: string
}

/** Quiet, minimal geometric spacer cell used inside partially-filled mini-blocks. */
function QuietCell() {
  return (
    <div className="flex items-center justify-center bg-surface/55" aria-hidden>
      <span className="h-1 w-1 rounded-full bg-block/25" />
    </div>
  )
}

/** Center Hub inner 3×3 block: Core Goal dead-center (slot 4) with active Pillars placed symmetrically. */
function CenterHubInner({
  grid,
  controller,
  interactive,
}: {
  grid: MandalaGrid
  controller: TileController
  interactive: boolean
}) {
  const { center, pillars } = getCenterHubCells(grid)
  const P = grid.activePillarCount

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
 * Pillar mini-block inside the 3×3 Mandala macro-grid:
 * - 2–3 habits → balanced 2×2 square (Pillar anchor at top-left)
 * - 4–5 habits → balanced 2×3 mini-block (Pillar anchor at top-left, equal-height cell)
 * - 6–8 habits → classic 3×3 Harada mini-block (Pillar anchor dead-center at slot 4)
 */
function PillarInner({
  header,
  habits,
  controller,
  interactive,
}: {
  header: CellRef
  habits: CellRef[]
  controller: TileController
  interactive: boolean
}) {
  const H = habits.length

  // 6–8 habits: true 3×3 Harada mini-block with Pillar Title dead-center
  if (H >= 6) {
    return (
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-px bg-line">
        {Array.from({ length: 9 }, (_, slot) => {
          if (slot === 4) {
            return <HabitTile key={header.key} cell={header} size="sm" controller={controller} interactive={interactive} />
          }
          const hIdx = slotToPillarIndex(H, slot)
          if (hIdx === -1) return <QuietCell key={`h-empty-${slot}`} />
          return <HabitTile key={habits[hIdx].key} cell={habits[hIdx]} size="sm" controller={controller} interactive={interactive} />
        })}
      </div>
    )
  }

  // 4–5 habits: balanced 2×3 mini-block (6 cells; Pillar Title as distinct anchor cell)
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

  // 2–3 habits: balanced 2×2 square mini-block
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
  onAddPillar,
  className = '',
}: Props) {
  const P = grid.activePillarCount
  const H = grid.habitsPerPillar
  const isEdit = interaction === 'edit'

  const sizeStyle = isEdit
    ? {
        width: 'min(calc(100dvh - 156px), calc(100vw - 48px), 740px)',
        height: 'min(calc(100dvh - 156px), calc(100vw - 48px), 740px)',
      }
    : {
        width: 'min(calc(100vw - 24px), calc(100dvh - 240px), 620px)',
        height: 'min(calc(100vw - 24px), calc(100dvh - 240px), 620px)',
      }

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
          className="relative block aspect-square min-h-0 min-w-0 overflow-hidden text-left"
        >
          {content}
          {isActive && (
            <span className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_0_2px_rgb(var(--accent))]" />
          )}
        </motion.button>
      )
    }
    return (
      <div key={`block-${blockId}`} className="group/block relative aspect-square min-h-0 min-w-0">
        {content}
        <button
          type="button"
          onClick={() => onZoomBlock(blockId)}
          title={`Focus on “${label}”`}
          aria-label={`Open ${label} in Focus view`}
          className="absolute right-1.5 top-1.5 z-20 hidden h-6 w-6 translate-y-0.5 place-items-center rounded-md border border-line bg-raised/95 text-muted opacity-0 shadow-lg backdrop-blur transition-all duration-200 hover:border-block hover:text-ink focus-visible:opacity-100 group-hover/block:translate-y-0 group-hover/block:opacity-100 lg:grid"
        >
          <Maximize2 className="h-3 w-3" strokeWidth={2.25} />
        </button>
      </div>
    )
  }

  return (
    <div
      data-mandala-grid="true"
      className={`cq grid aspect-square grid-cols-3 grid-rows-3 gap-[2px] overflow-hidden rounded-[10px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px] ${className}`}
      style={sizeStyle}
      role="grid"
      aria-label={`Mandala chart, ${P} pillars by ${H} habits`}
    >
      {Array.from({ length: 9 }, (_, slot) => {
        // Slot 4 is ALWAYS the Center Goal Hub
        if (slot === 4) {
          return wrapBlock(4, 'Core goal', <CenterHubInner grid={grid} controller={controller} interactive={isEdit} />)
        }

        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx === -1) {
          // Unused outer slot in live editor: subtle dashed "+ Add Pillar" button
          return onAddPillar ? (
            <button
              key={`add-slot-${slot}`}
              type="button"
              onClick={onAddPillar}
              title={`Add Pillar ${P + 1}`}
              aria-label={`Add Pillar ${P + 1}`}
              className="group/add flex aspect-square flex-col items-center justify-center gap-1.5 bg-surface/75 p-2 text-muted/55 transition hover:bg-accent/[0.06] hover:text-accent"
            >
              <span className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line/80 transition group-hover/add:border-accent/55">
                <Plus className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={1.75} />
                <span className="hidden text-[10.5px] font-semibold tracking-tight sm:inline">Add Pillar</span>
              </span>
            </button>
          ) : (
            <div key={`spacer-${slot}`} className="aspect-square bg-surface/55" />
          )
        }

        const blockId = IDX_TO_POS[pIdx]
        const { header, habits } = getPillarBlockCells(grid, pIdx)
        const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
        return wrapBlock(blockId, label, <PillarInner header={header} habits={habits} controller={controller} interactive={isEdit} />)
      })}
    </div>
  )
}
