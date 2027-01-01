import { motion } from 'framer-motion'
import { GripVertical, Maximize2 } from 'lucide-react'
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

/** Open transparent slot for unused outer corners in partial Mandala layouts (zero grey or dashed boxes). */
function QuietOuterSlot() {
  return <div data-quiet-slot="true" aria-hidden className="pointer-events-none aspect-square" />
}

/**
 * Shared zero-blank-spacer inner block layout for both Center Hub (1–8 pillars) and Pillar mini-blocks (2–8 habits):
 * - 1 item  → 1×2 stack (0 blanks)
 * - 2 items → full-width Anchor + 2 side-by-side items (0 blanks)
 * - 3 items → balanced 2×2 square (0 blanks)
 * - 4 items → full-width Anchor + balanced 2×2 items (0 blanks)
 * - 5 items → balanced 2×3 grid (0 blanks)
 * - 6 items → full-width Anchor + balanced 3×2 items (0 blanks)
 * - 7 items → 3×3 grid with 2-col Anchor + 7 items (0 blanks)
 * - 8 items → classic 3×3 Harada block with Anchor dead-center at slot 4 (0 blanks)
 */
function InnerBlockGrid({
  anchor,
  items,
  controller,
  interactive,
  tileSize,
  isCenterHub = false,
}: {
  anchor: CellRef
  items: CellRef[]
  controller: TileController
  interactive: boolean
  tileSize: 'sm' | 'md'
  isCenterHub?: boolean
}) {
  const n = items.length
  const hubAttr = isCenterHub ? 'true' : undefined

  if (n === 8) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-3 grid-rows-3 gap-px bg-line">
        {Array.from({ length: 9 }, (_, slot) => {
          if (slot === 4) {
            return <HabitTile key={anchor.key} cell={anchor} size={tileSize} controller={controller} interactive={interactive} />
          }
          const idx = slotToPillarIndex(8, slot)
          return <HabitTile key={items[idx].key} cell={items[idx]} size={tileSize} controller={controller} interactive={interactive} />
        })}
      </div>
    )
  }

  if (n === 7) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-3 grid-rows-3 gap-px bg-line">
        <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} className="col-span-2" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  if (n === 6) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-3 grid-rows-[0.82fr_1fr_1fr] gap-px bg-line">
        <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} className="col-span-3" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  if (n === 5) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-2 grid-rows-3 gap-px bg-line">
        <HabitTile cell={anchor} size="md" controller={controller} interactive={interactive} />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  if (n === 4) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-2 grid-rows-[0.78fr_1fr_1fr] gap-px bg-line">
        <HabitTile cell={anchor} size="md" controller={controller} interactive={interactive} className="col-span-2" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  if (n === 3) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-2 grid-rows-2 gap-px bg-line">
        <HabitTile cell={anchor} size="md" controller={controller} interactive={interactive} />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  if (n === 2) {
    return (
      <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-2 grid-rows-[0.85fr_1fr] gap-px bg-line">
        <HabitTile cell={anchor} size="md" controller={controller} interactive={interactive} className="col-span-2" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  return (
    <div data-center-hub={hubAttr} className="grid h-full w-full grid-cols-1 grid-rows-2 gap-px bg-line">
      <HabitTile cell={anchor} size="md" controller={controller} interactive={interactive} />
      {items.map((c) => (
        <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={interactive} />
      ))}
    </div>
  )
}

/** Center Hub inner block with zero blank dot spacers at every pillar count 1..8. */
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
  return (
    <InnerBlockGrid
      anchor={center}
      items={pillars}
      controller={controller}
      interactive={interactive}
      tileSize={compact ? 'md' : 'sm'}
      isCenterHub
    />
  )
}

/** Pillar mini-block with zero blank dot spacers at every habit count 2..8. */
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
  return (
    <InnerBlockGrid
      anchor={header}
      items={habits}
      controller={controller}
      interactive={interactive}
      tileSize={largeCells ? 'md' : 'sm'}
    />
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
  const drag = controller.activeDrag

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

  const wrapBlock = (blockId: number, label: string, content: React.ReactNode, pillarIndex?: number) => {
    const isPillar = pillarIndex !== undefined
    const isPillarSource = isPillar && drag?.payload.type === 'pillar' && drag.payload.pillarIndex === pillarIndex
    const isPillarDrop = isPillar && drag?.hover?.type === 'pillar' && drag.hover.pillarIndex === pillarIndex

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
      <div
        key={`block-${blockId}`}
        data-drop-pillar={isPillar ? String(pillarIndex) : undefined}
        data-drop-active={isPillarDrop ? 'true' : undefined}
        className={`group/block relative aspect-square min-h-0 min-w-0 transition-all duration-150 ${blockFrameClass} ${
          isPillarSource ? 'opacity-40 scale-[0.97]' : ''
        } ${isPillarDrop ? 'z-20 ring-2 ring-accent' : ''}`}
      >
        {content}

        {/* Pillar drop indicator overlay */}
        {isPillarDrop && (
          <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-accent/15">
            <span className="rounded-md bg-accent px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-on-accent shadow-lg">
              Move Pillar Here
            </span>
          </span>
        )}

        {/* Bottom-left Pillar drag / reorder handle (touch-safe, never collides with top-left/top-right habit controls or bottom-right Expand) */}
        {isPillar && P > 1 && (
          <button
            type="button"
            data-drag-handle={`pillar-${pillarIndex}`}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) =>
              controller.onStartDrag(
                { type: 'pillar', pillarIndex, label },
                e,
                () => controller.onOpenReorder({ type: 'pillar', pillarIndex }),
              )
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.stopPropagation()
                controller.onOpenReorder({ type: 'pillar', pillarIndex })
              }
            }}
            title={`Drag to reorder “${label}” (or click for Move options)`}
            aria-label={`Drag or press Enter to reorder pillar ${label}`}
            className="absolute bottom-1.5 left-1.5 z-20 grid h-6 w-6 touch-none cursor-grab place-items-center rounded-md border border-line bg-raised/95 text-muted opacity-70 shadow-lg backdrop-blur transition-all duration-150 hover:border-block hover:text-ink active:cursor-grabbing focus-visible:opacity-100 lg:opacity-0 lg:group-hover/block:opacity-100"
          >
            <GripVertical className="h-3 w-3" strokeWidth={2.25} />
          </button>
        )}

        {/* Bottom-right Expand to Focus button (never collides with top-right Star buttons) */}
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
            pIdx,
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
        return wrapBlock(
          blockId,
          label,
          <PillarInner header={header} habits={habits} controller={controller} interactive={isEdit} />,
          pIdx,
        )
      })}
    </div>
  )
}
