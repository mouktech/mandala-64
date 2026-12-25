import { motion } from 'framer-motion'
import { Maximize2 } from 'lucide-react'
import type { MandalaGrid } from '../types/grid'
import { getBlockCells, POS_TO_IDX } from '../hooks/useMandalaStore'
import { HabitTile, type TileController } from './HabitTile'

interface Props {
  grid: MandalaGrid
  controller: TileController
  /** 'edit' = desktop inline editing; 'navigate' = mobile Bird's-Eye (tap a block to zoom). */
  interaction: 'edit' | 'navigate'
  activeBlock?: number
  onZoomBlock: (block: number) => void
  className?: string
  style?: React.CSSProperties
}

export function MandalaFullGrid({ grid, controller, interaction, activeBlock, onZoomBlock, className = '', style }: Props) {
  return (
    <div
      className={`cq grid aspect-square grid-cols-3 gap-[2px] overflow-hidden rounded-[10px] border border-block/80 bg-block p-0 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] sm:gap-[3px] ${className}`}
      style={style}
      role="grid"
      aria-label="Mandala chart, 9 by 9"
    >
      {Array.from({ length: 9 }, (_, block) => {
        const cells = getBlockCells(grid, block)
        const label = block === 4 ? 'Core goal' : grid.pillars[POS_TO_IDX[block]].title || `Pillar ${POS_TO_IDX[block] + 1}`
        const inner = (
          <div className="grid h-full w-full grid-cols-3 gap-px bg-line">
            {cells.map((c) => (
              <HabitTile key={c.key} cell={c} size="sm" controller={controller} interactive={interaction === 'edit'} />
            ))}
          </div>
        )

        if (interaction === 'navigate') {
          const isActive = activeBlock === block
          return (
            <motion.button
              key={block}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onZoomBlock(block)}
              aria-label={`Zoom into ${label}`}
              className="relative block aspect-square overflow-hidden text-left"
            >
              {inner}
              {isActive && (
                <span className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_0_2px_rgb(var(--accent))]" />
              )}
            </motion.button>
          )
        }

        return (
          <div key={block} className="group/block relative aspect-square">
            {inner}
            <button
              type="button"
              onClick={() => onZoomBlock(block)}
              title={`Focus on “${label}”`}
              aria-label={`Open ${label} in Focus 3×3 view`}
              className="absolute right-1 top-1 z-20 grid h-6 w-6 translate-y-0.5 place-items-center rounded-md border border-line bg-raised/95 text-muted opacity-0 shadow-lg backdrop-blur transition-all duration-200 hover:border-block hover:text-ink focus-visible:opacity-100 group-hover/block:translate-y-0 group-hover/block:opacity-100"
            >
              <Maximize2 className="h-3 w-3" strokeWidth={2.25} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
