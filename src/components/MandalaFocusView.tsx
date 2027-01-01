import { AnimatePresence, motion } from 'framer-motion'
import type { CellRef } from '../types/grid'
import { slotToPillarIndex } from '../hooks/useMandalaStore'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  anchor: CellRef
  items: CellRef[]
  /** True when showing the Center Hub so pillar tiles support direct pillar drag reorder. */
  isCenterHub: boolean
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

/**
 * Zoomed single-block editor with ZERO blank dot spacer cells across every count 1..8:
 * - 1 item  → 1×2 stacked
 * - 2 items → full-width Anchor + 2 side-by-side items
 * - 3 items → balanced 2×2 square
 * - 4 items → full-width Anchor + balanced 2×2 active items (0 blanks)
 * - 5 items → balanced 2×3 grid (0 blanks)
 * - 6 items → full-width Anchor + balanced 3×2 active items (0 blanks)
 * - 7 items → 3×3 grid with 2-col Anchor + 7 active items (0 blanks)
 * - 8 items → classic 3×3 Harada block with Anchor dead-center (0 blanks)
 */
export function MandalaFocusView({
  anchor,
  items,
  isCenterHub,
  animKey,
  direction,
  controller,
  className = '',
  style,
}: Props) {
  const n = items.length

  const renderGrid = () => {
    // 8 items: classic 3×3 Harada layout with anchor dead-center
    if (n === 8) {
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
            const idx = slotToPillarIndex(8, slot)
            return (
              <HabitTile
                key={items[idx].key}
                cell={items[idx]}
                size="lg"
                controller={controller}
                draggablePillar={isCenterHub}
                className="tile-card rounded-[3.2cqw]"
              />
            )
          })}
        </div>
      )
    }

    // 7 items: 3×3 grid with 2-col Anchor + 7 active items (0 blanks)
    if (n === 7) {
      return (
        <div
          data-focus-grid="3x3-7"
          className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[1.8cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-2 rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              draggablePillar={isCenterHub}
              className="tile-card rounded-[3.2cqw]"
            />
          ))}
        </div>
      )
    }

    // 6 items: full-width Anchor banner + balanced 3×2 grid of active items (0 blanks)
    if (n === 6) {
      return (
        <div
          data-focus-grid="3x2"
          className="grid h-full w-full grid-cols-3 grid-rows-[0.82fr_1fr_1fr] gap-[1.8cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-3 rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              draggablePillar={isCenterHub}
              className="tile-card rounded-[3.2cqw]"
            />
          ))}
        </div>
      )
    }

    // 5 items: balanced 2×3 grid (0 blanks)
    if (n === 5) {
      return (
        <div
          data-focus-grid="2x3"
          className="grid h-full w-full grid-cols-2 grid-rows-3 gap-[2cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              draggablePillar={isCenterHub}
              className="tile-card rounded-[3.2cqw]"
            />
          ))}
        </div>
      )
    }

    // 4 items: full-width Anchor banner + balanced 2×2 grid of active items (0 blanks)
    if (n === 4) {
      return (
        <div
          data-focus-grid="2x2-banner"
          className="grid h-full w-full grid-cols-2 grid-rows-[0.78fr_1fr_1fr] gap-[2cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-2 rounded-[3.2cqw]" />
          {items.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              draggablePillar={isCenterHub}
              className="tile-card rounded-[3.2cqw]"
            />
          ))}
        </div>
      )
    }

    // 3 items: balanced 2×2 square (0 blanks)
    if (n === 3) {
      return (
        <div
          data-focus-grid="2x2"
          className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2.2cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
          {items.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              draggablePillar={isCenterHub}
              className="tile-card rounded-[3.4cqw]"
            />
          ))}
        </div>
      )
    }

    // 2 items: full-width Anchor + 2 side-by-side active items (0 blanks)
    if (n === 2) {
      return (
        <div
          data-focus-grid="2x1-banner"
          className="grid h-full w-full grid-cols-2 grid-rows-[0.85fr_1fr] gap-[2.2cqw]"
          role="grid"
          aria-label="Focused block"
        >
          <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card col-span-2 rounded-[3.4cqw]" />
          {items.map((c) => (
            <HabitTile
              key={c.key}
              cell={c}
              size="lg"
              controller={controller}
              draggablePillar={isCenterHub}
              className="tile-card rounded-[3.4cqw]"
            />
          ))}
        </div>
      )
    }

    // 1 item: clean 2-row stack (0 blanks)
    return (
      <div
        data-focus-grid="1x2"
        className="grid h-full w-full grid-cols-1 grid-rows-2 gap-[2.2cqw]"
        role="grid"
        aria-label="Focused block"
      >
        <HabitTile cell={anchor} size="lg" controller={controller} className="tile-card rounded-[3.4cqw]" />
        {items.map((c) => (
          <HabitTile
            key={c.key}
            cell={c}
            size="lg"
            controller={controller}
            draggablePillar={isCenterHub}
            className="tile-card rounded-[3.4cqw]"
          />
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
