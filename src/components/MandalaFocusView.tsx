import { AnimatePresence, motion } from 'framer-motion'
import type { CellRef } from '../types/grid'
import { slotToPillarIndex } from '../hooks/useMandalaStore'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  anchor: CellRef
  items: CellRef[]
  /** Changing this key animates block transitions. */
  animKey: string
  /** Direction of travel used for the slide transition (-1..1 on each axis). */
  direction: { x: number; y: number }
  controller: TileController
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
      className="flex items-center justify-center rounded-[3.2cqw] border border-line/40 bg-surface/35"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-block/25" />
    </div>
  )
}

/**
 * Zoomed single-block editor for both Core Hub and Pillar blocks:
 * - 1–3 items → balanced 2×2 square (no 5-cell Add clutter)
 * - 4–5 items → balanced 2×3 mini-block
 * - 6–8 items → classic 3×3 Harada block with anchor dead-center
 */
export function MandalaFocusView({
  anchor,
  items,
  animKey,
  direction,
  controller,
  className = '',
  style,
}: Props) {
  const n = items.length

  const renderGrid = () => {
    // 6–8 pillars or habits: classic 3×3 Harada layout with anchor dead-center
    if (n >= 6) {
      return (
        <div
          data-focus-grid="3x3"
          className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[1.8cqw]"
          role="grid"
          aria-label="Focused block"
        >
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
            return <QuietFocusTile key={`quiet-${slot}`} />
          })}
        </div>
      )
    }

    // 4–5 pillars or habits: balanced 2×3 square-ish block
    if (n >= 4) {
      return (
        <div
          data-focus-grid="2x3"
          className="grid h-full w-full grid-cols-2 grid-rows-3 gap-[2cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
          ))}
          {n === 4 && <QuietFocusTile />}
        </div>
      )
    }

    // 1–3 pillars or habits: balanced 2×2 square block
    return (
      <div
        data-focus-grid="2x2"
        className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2.2cqw]"
        role="grid"
        aria-label="Focused block"
      >
        <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
        {items.map((c) => (
          <HabitTile key={c.key} cell={c} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
        ))}
        {Array.from({ length: Math.max(0, 3 - n) }, (_, i) => (
          <QuietFocusTile key={`quiet-2x2-${i}`} />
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
