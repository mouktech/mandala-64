import { motion } from 'framer-motion'
import type { MandalaGrid } from '../types/grid'
import { blockFilled, POS_TO_IDX } from '../hooks/useMandalaStore'

interface Props {
  grid: MandalaGrid
  activeBlock: number
  onSelect: (block: number) => void
  size?: 'md' | 'lg'
}

/** Interactive 3×3 navigator. Each block shows 9 fill dots; the active block gets a sliding ring. */
export function MiniMap({ grid, activeBlock, onSelect, size = 'md' }: Props) {
  const cell = size === 'lg' ? 'h-12 w-12' : 'h-10 w-10'
  return (
    <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Block navigator">
      {Array.from({ length: 9 }, (_, b) => {
        const filled = blockFilled(grid, b)
        const count = filled.filter(Boolean).length
        const isActive = b === activeBlock
        const name = b === 4 ? 'Core goal' : grid.pillars[POS_TO_IDX[b]].title || `Pillar ${POS_TO_IDX[b] + 1}`
        return (
          <button
            key={b}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={`${name} — ${count} of 9 filled`}
            title={name}
            onClick={() => onSelect(b)}
            className={`relative grid ${cell} place-items-center rounded-lg border transition-colors duration-200 ${
              isActive ? 'border-transparent bg-accent/10' : 'border-line bg-cell hover:border-block/70'
            }`}
            style={{ opacity: isActive ? 1 : 0.55 + (count / 9) * 0.45 }}
          >
            {isActive && (
              <motion.span
                layoutId="minimap-active"
                className="absolute inset-0 rounded-lg shadow-[inset_0_0_0_1.5px_rgb(var(--accent)),0_0_14px_rgb(var(--accent)/calc(var(--glow)*0.8))]"
                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
              />
            )}
            <span className="relative grid grid-cols-3 gap-[3px]">
              {filled.map((f, i) => (
                <span
                  key={i}
                  className={`h-[5px] w-[5px] rounded-full transition-colors ${
                    i === 4
                      ? f
                        ? 'bg-accent'
                        : 'bg-accent/30'
                      : f
                        ? isActive
                          ? 'bg-ink'
                          : 'bg-ink/70'
                        : 'bg-ink/15'
                  }`}
                />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}
