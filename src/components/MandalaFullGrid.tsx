import { motion } from 'framer-motion'
import { Maximize2, Plus } from 'lucide-react'
import type { CellRef, MandalaGrid } from '../types/grid'
import { getBlockCells, getCenterHubCells, getPillarBlockCells, IDX_TO_POS, POS_TO_IDX } from '../hooks/useMandalaStore'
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

/** Renders 1 anchor cell + N surrounding cells in a balanced, gap-free sub-grid. */
function InnerBlockGrid({
  anchor,
  items,
  tileSize,
  controller,
  interactive,
  onAddSlot,
  addSlotLabel,
}: {
  anchor: CellRef
  items: CellRef[]
  tileSize: 'sm' | 'md'
  controller: TileController
  interactive: boolean
  onAddSlot?: () => void
  addSlotLabel?: string
}) {
  const n = items.length

  // Classic 3×3 Harada inner block (7 or 8 items around center anchor)
  if (n >= 7) {
    const slots: (CellRef | null)[] = Array.from({ length: 9 }, (_, pos) => {
      if (pos === 4) return anchor
      const idx = POS_TO_IDX[pos]
      return items[idx] ?? null
    })
    return (
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-px bg-line">
        {slots.map((c, i) =>
          c ? (
            <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
          ) : interactive && onAddSlot ? (
            <button
              key={`add-${i}`}
              type="button"
              onClick={onAddSlot}
              title={addSlotLabel}
              className="flex flex-col items-center justify-center gap-0.5 border border-dashed border-line/80 bg-cell/50 text-muted/60 transition hover:border-accent/60 hover:bg-accent/5 hover:text-accent"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div key={`empty-${i}`} className="bg-cell/40" />
          ),
        )}
      </div>
    )
  }

  // Exact 2×2 square for 3 items (1 anchor + 3 items = 4 cells)
  if (n === 3) {
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-px bg-line">
        <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  // 4 items: Anchor header spanning top + crisp 2×2 grid
  if (n === 4) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-px bg-line" style={{ gridTemplateRows: '0.66fr 1fr 1fr' }}>
        <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} className="col-span-2" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  // 5 or 6 items: Anchor header spanning top + 3×2 grid
  if (n === 5 || n === 6) {
    return (
      <div className="grid h-full w-full grid-cols-3 gap-px bg-line" style={{ gridTemplateRows: '0.68fr 1fr 1fr' }}>
        <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} className="col-span-3" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
        ))}
        {n === 5 &&
          (interactive && onAddSlot ? (
            <button
              type="button"
              onClick={onAddSlot}
              title={addSlotLabel}
              className="flex flex-col items-center justify-center gap-0.5 bg-cell/50 text-muted/60 transition hover:bg-accent/5 hover:text-accent"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="bg-cell/35" />
          ))}
      </div>
    )
  }

  // 2 items: Anchor header + 2×1 row
  if (n === 2) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-px bg-line" style={{ gridTemplateRows: '0.72fr 1fr' }}>
        <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} className="col-span-2" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
        ))}
      </div>
    )
  }

  // 1 item: Anchor + 1 cell
  return (
    <div className="grid h-full w-full grid-cols-1 gap-px bg-line" style={{ gridTemplateRows: '0.72fr 1fr' }}>
      <HabitTile cell={anchor} size={tileSize} controller={controller} interactive={interactive} />
      {items.map((c) => (
        <HabitTile key={c.key} cell={c} size={tileSize} controller={controller} interactive={interactive} />
      ))}
    </div>
  )
}

export function MandalaFullGrid({ grid, controller, interaction, activeBlock, onZoomBlock, onAddPillar, className = '' }: Props) {
  const P = grid.activePillarCount
  const H = grid.habitsPerPillar
  const isEdit = interaction === 'edit'

  const wrapBlock = (blockId: number, label: string, content: React.ReactNode, aspectClass = 'aspect-square') => {
    if (!isEdit) {
      const isActive = activeBlock === blockId
      return (
        <motion.button
          key={blockId}
          type="button"
          whileTap={{ scale: 0.975 }}
          onClick={() => onZoomBlock(blockId)}
          aria-label={`Zoom into ${label}`}
          className={`relative block overflow-hidden text-left ${aspectClass}`}
        >
          {content}
          {isActive && (
            <span className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_0_2px_rgb(var(--accent))]" />
          )}
        </motion.button>
      )
    }
    return (
      <div key={blockId} className={`group/block relative ${aspectClass}`}>
        {content}
        <button
          type="button"
          onClick={() => onZoomBlock(blockId)}
          title={`Focus on “${label}”`}
          aria-label={`Open ${label} in Focus view`}
          className="absolute right-1.5 top-1.5 z-20 grid h-6 w-6 translate-y-0.5 place-items-center rounded-md border border-line bg-raised/95 text-muted opacity-0 shadow-lg backdrop-blur transition-all duration-200 hover:border-block hover:text-ink focus-visible:opacity-100 group-hover/block:translate-y-0 group-hover/block:opacity-100"
        >
          <Maximize2 className="h-3 w-3" strokeWidth={2.25} />
        </button>
      </div>
    )
  }

  /* ── 1. Classic 3×3 outer Mandala for 7 or 8 pillars ── */
  if (P >= 7) {
    const sizeStyle = isEdit
      ? { width: 'min(78vh, 80vw)', height: 'min(78vh, 80vw)' }
      : { width: 'min(calc(100vw - 24px), 640px)', height: 'min(calc(100vw - 24px), 640px)' }
    const tileSize = H >= 7 ? 'sm' : 'sm'

    return (
      <div
        className={`cq grid aspect-square grid-cols-3 gap-[2px] overflow-hidden rounded-[10px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px] ${className}`}
        style={sizeStyle}
        role="grid"
        aria-label={`Mandala chart, ${P} pillars by ${H} habits`}
      >
        {Array.from({ length: 9 }, (_, block) => {
          if (block === 4) {
            const { center, pillars } = getCenterHubCells(grid)
            const content =
              P === 8 ? (
                <div className="grid h-full w-full grid-cols-3 gap-px bg-line">
                  {getBlockCells(grid, 4).map((c) => (
                    <HabitTile key={c.key} cell={c} size="sm" controller={controller} interactive={isEdit} />
                  ))}
                </div>
              ) : (
                <InnerBlockGrid
                  anchor={center}
                  items={pillars}
                  tileSize="sm"
                  controller={controller}
                  interactive={isEdit}
                  onAddSlot={onAddPillar}
                  addSlotLabel="Add 8th pillar"
                />
              )
            return wrapBlock(4, 'Core goal', content)
          }

          const pIdx = POS_TO_IDX[block]
          if (pIdx >= P) {
            // 8th slot when P === 7: subtle dashed "+ Add Pillar" slot
            return isEdit && onAddPillar ? (
              <button
                key={`add-pillar-${block}`}
                type="button"
                onClick={onAddPillar}
                className="flex aspect-square flex-col items-center justify-center gap-1.5 bg-cell/70 text-muted/70 transition hover:bg-accent/[0.06] hover:text-accent"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full border border-dashed border-current">
                  <Plus className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-semibold">Add Pillar 8</span>
              </button>
            ) : (
              <div key={`inactive-${block}`} className="aspect-square bg-cell/40" />
            )
          }

          const { header, habits } = getPillarBlockCells(grid, pIdx)
          const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
          const content =
            H === 8 ? (
              <div className="grid h-full w-full grid-cols-3 gap-px bg-line">
                {getBlockCells(grid, block).map((c) => (
                  <HabitTile key={c.key} cell={c} size="sm" controller={controller} interactive={isEdit} />
                ))}
              </div>
            ) : (
              <InnerBlockGrid anchor={header} items={habits} tileSize={tileSize} controller={controller} interactive={isEdit} />
            )
          return wrapBlock(block, label, content)
        })}
      </div>
    )
  }

  /* ── 2. Exact 2×2 square Mandala for 3 pillars (Lite 3×3 = perfect 4×4 square) ── */
  if (P === 3) {
    const { center, pillars } = getCenterHubCells(grid)
    const sizeStyle = isEdit
      ? { width: 'min(76vh, 76vw)', height: 'min(76vh, 76vw)' }
      : { width: 'min(calc(100vw - 24px), 560px)', height: 'min(calc(100vw - 24px), 560px)' }
    const tileSize = H >= 7 ? 'sm' : 'md'

    return (
      <div
        className={`cq grid aspect-square grid-cols-2 gap-[2.5px] overflow-hidden rounded-[12px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px] ${className}`}
        style={sizeStyle}
        role="grid"
        aria-label={`Mandala chart, 3 pillars by ${H} habits`}
      >
        {wrapBlock(
          4,
          'Core goal',
          <InnerBlockGrid anchor={center} items={pillars} tileSize="md" controller={controller} interactive={isEdit} />,
        )}
        {Array.from({ length: 3 }, (_, pIdx) => {
          const blockId = IDX_TO_POS[pIdx]
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
          return wrapBlock(
            blockId,
            label,
            <InnerBlockGrid anchor={header} items={habits} tileSize={tileSize} controller={controller} interactive={isEdit} />,
          )
        })}
      </div>
    )
  }

  /* ── 3. Exact 3×2 Mandala for 5 pillars (Center Hub + 5 Pillar blocks = 6 balanced blocks) ── */
  if (P === 5) {
    const { center, pillars } = getCenterHubCells(grid)
    const sizeStyle = isEdit ? { width: 'min(92vw, 960px)' } : { width: 'min(calc(100vw - 24px), 640px)' }
    const tileSize = H >= 7 ? 'sm' : 'md'

    return (
      <div
        className={`cq grid grid-cols-3 gap-[2.5px] overflow-hidden rounded-[12px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px] ${className}`}
        style={sizeStyle}
        role="grid"
        aria-label={`Mandala chart, 5 pillars by ${H} habits`}
      >
        {wrapBlock(
          4,
          'Core goal',
          <InnerBlockGrid
            anchor={center}
            items={pillars}
            tileSize="md"
            controller={controller}
            interactive={isEdit}
            onAddSlot={onAddPillar}
            addSlotLabel="Add 6th pillar"
          />,
        )}
        {Array.from({ length: 5 }, (_, pIdx) => {
          const blockId = IDX_TO_POS[pIdx]
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
          return wrapBlock(
            blockId,
            label,
            <InnerBlockGrid anchor={header} items={habits} tileSize={tileSize} controller={controller} interactive={isEdit} />,
          )
        })}
      </div>
    )
  }

  /* ── 4. Top Hub Strip + Balanced Pillar Grid for 1, 2, 4 (Balanced), and 6 (Focused) pillars ── */
  const { center, pillars } = getCenterHubCells(grid)
  const outerCols = P === 1 ? 'grid-cols-1' : P === 6 ? 'grid-cols-3' : 'grid-cols-2'
  const pillarStripCols = P === 1 ? 'grid-cols-1' : P === 2 ? 'grid-cols-2' : P === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
  const widthStyle = isEdit
    ? P === 6
      ? { width: 'min(88vw, 980px)' }
      : P === 4
        ? { width: 'min(76vh, 780px)' }
        : P === 2
          ? { width: 'min(76vw, 720px)' }
          : { width: 'min(64vh, 460px)' }
    : { width: 'min(calc(100vw - 24px), 640px)' }
  const tileSize = H >= 7 ? 'sm' : 'md'
  const blockAspect = P === 6 ? 'aspect-[1/0.84]' : P === 4 ? 'aspect-[1/0.86]' : 'aspect-square'

  const hubStrip = (
    <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-[1.2fr_2.2fr]">
      <HabitTile cell={center} size="md" controller={controller} interactive={isEdit} className="min-h-[54px] sm:min-h-[68px]" />
      <div className={`grid gap-px bg-line ${pillarStripCols}`}>
        {pillars.map((c) => (
          <HabitTile key={c.key} cell={c} size="md" controller={controller} interactive={isEdit} className="min-h-[38px]" />
        ))}
      </div>
    </div>
  )

  return (
    <div
      className={`cq flex flex-col gap-[2.5px] overflow-hidden rounded-[12px] border border-block/80 bg-block shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px] ${className}`}
      style={widthStyle}
      role="grid"
      aria-label={`Mandala chart, ${P} pillars by ${H} habits`}
    >
      {wrapBlock(4, 'Core goal', hubStrip, '')}
      <div className={`grid gap-[2.5px] bg-block sm:gap-[3px] ${outerCols}`}>
        {Array.from({ length: P }, (_, pIdx) => {
          const blockId = IDX_TO_POS[pIdx]
          const { header, habits } = getPillarBlockCells(grid, pIdx)
          const label = grid.pillars[pIdx].title || `Pillar ${pIdx + 1}`
          return wrapBlock(
            blockId,
            label,
            <InnerBlockGrid anchor={header} items={habits} tileSize={tileSize} controller={controller} interactive={isEdit} />,
            blockAspect,
          )
        })}
      </div>
    </div>
  )
}
