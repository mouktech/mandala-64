import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import type { CellRef } from '../types/grid'
import { POS_TO_IDX } from '../hooks/useMandalaStore'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  anchor: CellRef
  items: CellRef[]
  /** Changing this key animates block transitions. */
  animKey: string
  /** Direction of travel used for the slide transition (-1..1 on each axis). */
  direction: { x: number; y: number }
  controller: TileController
  /** Optional quick action shown on dashed empty slots when odd (5 or 7 items). */
  onAddSlot?: () => void
  addSlotLabel?: string
  className?: string
  style?: React.CSSProperties
}

const variants = {
  enter: (d: { x: number; y: number }) => ({ opacity: 0, x: d.x * 44, y: d.y * 44, scale: 0.97 }),
  center: { opacity: 1, x: 0, y: 0, scale: 1 },
  exit: (d: { x: number; y: number }) => ({ opacity: 0, x: d.x * -44, y: d.y * -44, scale: 0.97 }),
}

/** Zoomed single-block editor that adapts cleanly to 1..8 surrounding items. */
export function MandalaFocusView({
  anchor,
  items,
  animKey,
  direction,
  controller,
  onAddSlot,
  addSlotLabel = 'Add slot',
  className = '',
  style,
}: Props) {
  const n = items.length

  const renderGrid = () => {
    // Classic 3×3 Harada block (7 or 8 items around center)
    if (n >= 7) {
      const slots: (CellRef | null)[] = Array.from({ length: 9 }, (_, pos) => {
        if (pos === 4) return anchor
        const idx = POS_TO_IDX[pos]
        return items[idx] ?? null
      })
      return (
        <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[1.8cqw]" role="grid" aria-label="Focused block">
          {slots.map((c, i) =>
            c ? (
              <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
            ) : onAddSlot ? (
              <button
                key={`add-${i}`}
                type="button"
                onClick={onAddSlot}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[3.2cqw] border border-dashed border-line bg-cell/50 text-muted/70 transition hover:border-accent/60 hover:bg-accent/5 hover:text-accent"
              >
                <Plus className="h-5 w-5" />
                <span className="text-[12px] font-semibold">{addSlotLabel}</span>
              </button>
            ) : (
              <div key={`blank-${i}`} className="rounded-[3.2cqw] border border-dashed border-line/50 bg-cell/30" />
            ),
          )}
        </div>
      )
    }

    // Exact 2×2 square for 3 items (1 anchor + 3 items)
    if (n === 3) {
      return (
        <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2.2cqw]" role="grid" aria-label="Focused block">
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.6cqw]" />
          {items.map((c) => (
            <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.6cqw]" />
          ))}
        </div>
      )
    }

    // 4 items: Anchor banner on top + 2×2 grid of 4 square-ish tiles
    if (n === 4) {
      return (
        <div
          className="grid h-full w-full grid-cols-2 gap-[2.2cqw]"
          style={{ gridTemplateRows: '0.62fr 1fr 1fr' }}
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-2 rounded-[3.4cqw]" />
          {items.map((c) => (
            <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
          ))}
        </div>
      )
    }

    // 5 or 6 items: Anchor banner on top + 3×2 grid
    if (n === 5 || n === 6) {
      return (
        <div
          className="grid h-full w-full grid-cols-3 gap-[2cqw]"
          style={{ gridTemplateRows: '0.62fr 1fr 1fr' }}
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-3 rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
          ))}
          {n === 5 &&
            (onAddSlot ? (
              <button
                type="button"
                onClick={onAddSlot}
                className="flex flex-col items-center justify-center gap-1 rounded-[3.2cqw] border border-dashed border-line bg-cell/50 text-muted/70 transition hover:border-accent/60 hover:bg-accent/5 hover:text-accent"
              >
                <Plus className="h-5 w-5" />
                <span className="text-[11.5px] font-semibold">{addSlotLabel}</span>
              </button>
            ) : (
              <div className="rounded-[3.2cqw] border border-dashed border-line/50 bg-cell/30" />
            ))}
        </div>
      )
    }

    // 2 items: Anchor banner on top + 2 side-by-side tiles
    if (n === 2) {
      return (
        <div
          className="grid h-full w-full grid-cols-2 gap-[2.4cqw]"
          style={{ gridTemplateRows: '0.72fr 1fr' }}
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-2 rounded-[3.6cqw]" />
          {items.map((c) => (
            <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.6cqw]" />
          ))}
        </div>
      )
    }

    // 1 item: Anchor + single item
    return (
      <div
        className="grid h-full w-full grid-cols-1 gap-[2.4cqw]"
        style={{ gridTemplateRows: '0.72fr 1fr' }}
        role="grid"
        aria-label="Focused block"
      >
        <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.6cqw]" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.6cqw]" />
        ))}
      </div>
    )
  }

  return (
    <div className={`cq relative aspect-square ${className}`} style={style}>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.div
          key={animKey}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ type: 'spring', stiffness: 380, damping: 34, mass: 0.8 }}
          className="absolute inset-0"
        >
          {renderGrid()}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
