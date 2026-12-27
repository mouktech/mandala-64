import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import type { CellRef } from '../types/grid'
import { slotToPillarIndex } from '../hooks/useMandalaStore'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  anchor: CellRef
  items: CellRef[]
  /** True when viewing the Center Hub (always 3×3 symmetrical Mandala with Core Goal dead-center). */
  isCenterHub: boolean
  /** Changing this key animates block transitions. */
  animKey: string
  /** Direction of travel used for the slide transition (-1..1 on each axis). */
  direction: { x: number; y: number }
  controller: TileController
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

function QuietFocusTile() {
  return (
    <div
      aria-hidden
      className="flex items-center justify-center rounded-[3.2cqw] border border-line/50 bg-surface/45"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-block/30" />
    </div>
  )
}

/** Zoomed single-block editor preserving symmetrical 3×3 Center Hub and 2×2 / 2×3 / 3×3 Pillar mini-blocks. */
export function MandalaFocusView({
  anchor,
  items,
  isCenterHub,
  animKey,
  direction,
  controller,
  onAddSlot,
  addSlotLabel = 'Add Pillar',
  className = '',
  style,
}: Props) {
  const n = items.length

  const renderGrid = () => {
    // Center Hub OR 6–8 habit Pillar Block: true 3×3 symmetrical Harada layout with anchor dead-center
    if (isCenterHub || n >= 6) {
      return (
        <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[1.8cqw]" role="grid" aria-label="Focused block">
          {Array.from({ length: 9 }, (_, slot) => {
            if (slot === 4) {
              return (
                <HabitTile
                  key={anchor.key}
                  cell={anchor}
                  size="lg"
                  controller={controller}
                  className="tile-card rounded-[3.2cqw]"
                />
              )
            }
            const idx = slotToPillarIndex(n, slot)
            if (idx !== -1) {
              return (
                <HabitTile
                  key={items[idx].key}
                  cell={items[idx]}
                  size="lg"
                  controller={controller}
                  className="tile-card rounded-[3.2cqw]"
                />
              )
            }
            if (isCenterHub && onAddSlot) {
              return (
                <button
                  key={`add-${slot}`}
                  type="button"
                  onClick={onAddSlot}
                  title={addSlotLabel}
                  aria-label={addSlotLabel}
                  className="flex flex-col items-center justify-center gap-1 rounded-[3.2cqw] border border-dashed border-line/80 bg-surface/40 text-muted/55 transition hover:border-accent/60 hover:bg-accent/5 hover:text-accent"
                >
                  <Plus className="h-4 w-4" />
                  <span className="text-[11px] font-semibold">Add</span>
                </button>
              )
            }
            return <QuietFocusTile key={`quiet-${slot}`} />
          })}
        </div>
      )
    }

    // 4–5 habits: balanced 2×3 square-ish mini-block (Pillar Title as equal-height anchor)
    if (n >= 4) {
      return (
        <div className="grid h-full w-full grid-cols-2 grid-rows-3 gap-[2cqw]" role="grid" aria-label="Focused block">
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
          ))}
          {n === 4 && <QuietFocusTile />}
        </div>
      )
    }

    // 2–3 habits: balanced 2×2 square mini-block
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2.2cqw]" role="grid" aria-label="Focused block">
        <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
        ))}
        {n === 2 && <QuietFocusTile />}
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
