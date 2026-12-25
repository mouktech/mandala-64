import { AnimatePresence, motion } from 'framer-motion'
import type { CellRef } from '../types/grid'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  cells: CellRef[]
  /** Changing this key animates the block transition (e.g. the active block index). */
  animKey: string
  /** Direction of travel used for the slide transition (-1..1 on each axis). */
  direction: { x: number; y: number }
  controller: TileController
  className?: string
  style?: React.CSSProperties
}

const variants = {
  enter: (d: { x: number; y: number }) => ({ opacity: 0, x: d.x * 48, y: d.y * 48, scale: 0.97 }),
  center: { opacity: 1, x: 0, y: 0, scale: 1 },
  exit: (d: { x: number; y: number }) => ({ opacity: 0, x: d.x * -48, y: d.y * -48, scale: 0.97 }),
}

/** A single zoomed-in 3×3 block with large, tap-friendly tiles. Also used for Mini (3×3) grids. */
export function MandalaFocusView({ cells, animKey, direction, controller, className = '', style }: Props) {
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
          className="absolute inset-0 grid grid-cols-3 gap-[1.6cqw]"
          role="grid"
          aria-label="3 by 3 block"
        >
          {cells.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              className="tile-card rounded-[3.2cqw]"
            />
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
