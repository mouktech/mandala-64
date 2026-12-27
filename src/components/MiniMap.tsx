import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import type { MandalaGrid } from '../types/grid'
import { blockFilled, IDX_TO_POS, slotToPillarIndex } from '../hooks/useMandalaStore'

interface Props {
  grid: MandalaGrid
  activeBlock: number
  onSelect: (block: number) => void
  onAddPillar?: () => void
  size?: 'md' | 'lg'
}

/** Symmetrical 3×3 block navigator mirroring the exact outer Mandala geometry for all pillar counts (1..8). */
export function MiniMap({ grid, activeBlock, onSelect, onAddPillar, size = 'md' }: Props) {
  const P = grid.activePillarCount
  const cell = size === 'lg' ? 'h-12 w-12' : 'h-9 w-9 xs:h-10 xs:w-10'

  const renderTile = (blockId: number, label: string, isCenter: boolean) => {
    const filled = blockFilled(grid, blockId)
    const total = Math.max(1, filled.length)
    const count = filled.filter(Boolean).length
    const isActive = blockId === activeBlock
    const dotCols = total <= 4 ? 'grid-cols-2' : 'grid-cols-3'

    return (
      <button
        key={`map-${blockId}`}
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-label={`${label} — ${count} of ${total} filled`}
        title={label}
        onClick={() => onSelect(blockId)}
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

  return (
    <div className="grid shrink-0 grid-cols-3 gap-1.5" role="tablist" aria-label="Block navigator">
      {Array.from({ length: 9 }, (_, slot) => {
        if (slot === 4) return renderTile(4, 'Core goal', true)
        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx !== -1) {
          const blockId = IDX_TO_POS[pIdx]
          const label = grid.pillars[pIdx]?.title || `Pillar ${pIdx + 1}`
          return renderTile(blockId, label, false)
        }
        return onAddPillar ? (
          <button
            key={`map-add-${slot}`}
            type="button"
            onClick={onAddPillar}
            title={`Add Pillar ${P + 1}`}
            aria-label={`Add Pillar ${P + 1}`}
            className={`grid ${cell} place-items-center rounded-lg border border-dashed border-line/70 bg-surface/40 text-muted/45 transition hover:border-accent/60 hover:text-accent`}
          >
            <Plus className="h-3 w-3" />
          </button>
        ) : (
          <span key={`map-empty-${slot}`} className={`block ${cell} rounded-lg bg-surface/30`} />
        )
      })}
    </div>
  )
}
