import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import type { MandalaGrid } from '../types/grid'
import { blockFilled, IDX_TO_POS, POS_TO_IDX } from '../hooks/useMandalaStore'

interface Props {
  grid: MandalaGrid
  activeBlock: number
  onSelect: (block: number) => void
  onAddPillar?: () => void
  size?: 'md' | 'lg'
}

/** Interactive block navigator that adapts cleanly to 1..8 active pillars with fill-progress dots. */
export function MiniMap({ grid, activeBlock, onSelect, onAddPillar, size = 'md' }: Props) {
  const P = grid.activePillarCount
  const cell = size === 'lg' ? 'h-12 w-12' : 'h-10 w-10'

  const renderTile = (b: number) => {
    const filled = blockFilled(grid, b)
    const total = Math.max(1, filled.length)
    const count = filled.filter(Boolean).length
    const isActive = b === activeBlock
    const isCenter = b === 4
    const pIdx = POS_TO_IDX[b]
    const name = isCenter ? 'Core goal' : grid.pillars[pIdx]?.title || `Pillar ${pIdx + 1}`

    // Pick dot grid columns based on how many cells live inside this block
    const dotCols = total <= 4 ? 'grid-cols-2' : 'grid-cols-3'

    return (
      <button
        key={b}
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-label={`${name} — ${count} of ${total} filled`}
        title={name}
        onClick={() => onSelect(b)}
        className={`relative grid ${cell} place-items-center rounded-lg border transition-colors duration-200 ${
          isActive ? 'border-transparent bg-accent/10' : 'border-line bg-cell hover:border-block/70'
        }`}
        style={{ opacity: isActive ? 1 : 0.62 + (count / total) * 0.38 }}
      >
        {isActive && (
          <motion.span
            layoutId="minimap-active"
            className="absolute inset-0 rounded-lg shadow-[inset_0_0_0_1.5px_rgb(var(--accent)),0_0_14px_rgb(var(--accent)/calc(var(--glow)*0.8))]"
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
          />
        )}
        <span className={`relative grid ${dotCols} gap-[3px]`}>
          {filled.slice(0, 9).map((f, i) => (
            <span
              key={i}
              className={`h-[5px] w-[5px] rounded-full transition-colors ${
                i === 0
                  ? f || isCenter
                    ? 'bg-accent'
                    : 'bg-accent/40'
                  : f
                    ? isActive
                      ? 'bg-ink'
                      : 'bg-ink/75'
                    : 'bg-ink/15'
              }`}
            />
          ))}
        </span>
      </button>
    )
  }

  // Classic 3×3 map for 7 or 8 pillars
  if (P >= 7) {
    return (
      <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Block navigator">
        {Array.from({ length: 9 }, (_, b) => {
          if (b === 4) return renderTile(4)
          const pIdx = POS_TO_IDX[b]
          if (pIdx < P) return renderTile(b)
          return onAddPillar ? (
            <button
              key={`add-${b}`}
              type="button"
              onClick={onAddPillar}
              title="Add Pillar 8"
              aria-label="Add Pillar 8"
              className={`grid ${cell} place-items-center rounded-lg border border-dashed border-line bg-cell/40 text-muted/60 transition hover:border-accent/60 hover:text-accent`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span key={`empty-${b}`} className={`block ${cell}`} />
          )
        })}
      </div>
    )
  }

  // Compact adaptive map for 1..6 pillars: Center Hub + active pillars (+ subtle add button if < 8)
  const blocks = [4, ...Array.from({ length: P }, (_, p) => IDX_TO_POS[p])]
  const cols = blocks.length <= 4 ? 'grid-cols-2' : 'grid-cols-3'

  return (
    <div className={`grid ${cols} gap-1.5`} role="tablist" aria-label="Block navigator">
      {blocks.map((b) => renderTile(b))}
      {onAddPillar && P < 8 && (blocks.length === 2 || blocks.length === 5 || blocks.length === 7) && (
        <button
          type="button"
          onClick={onAddPillar}
          title={`Add Pillar ${P + 1}`}
          aria-label={`Add Pillar ${P + 1}`}
          className={`grid ${cell} place-items-center rounded-lg border border-dashed border-line bg-cell/40 text-muted/60 transition hover:border-accent/60 hover:text-accent`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
