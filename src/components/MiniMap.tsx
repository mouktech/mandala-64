import { motion } from 'framer-motion'
import type { MandalaGrid } from '../types/grid'
import {
  blockFilled,
  filledCount,
  IDX_TO_POS,
  pillarFilledCount,
  slotToPillarIndex,
} from '../hooks/useMandalaStore'

interface Props {
  grid: MandalaGrid
  activeBlock: number
  onSelect: (block: number) => void
  size?: 'md' | 'lg'
}

/** Block navigator mirroring the exact outer Mandala geometry (2×2 for 1–3 pillars, 3×3 for 4–8) with habit-only progress counts. */
export function MiniMap({ grid, activeBlock, onSelect, size = 'md' }: Props) {
  const P = grid.activePillarCount
  const cell = size === 'lg' ? 'h-12 w-12' : 'h-9 w-9 xs:h-10 xs:w-10'

  const renderTile = (blockId: number, label: string, isCenter: boolean, pillarIndex: number) => {
    const dots = blockFilled(grid, blockId)
    const { filled, total } = isCenter ? filledCount(grid) : pillarFilledCount(grid, pillarIndex)
    const isActive = blockId === activeBlock
    const dotCols = dots.length <= 4 ? 'grid-cols-2' : 'grid-cols-3'

    return (
      <button
        key={`map-${blockId}`}
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-label={`${label} — ${filled}/${total} habits`}
        title={`${label} · ${filled}/${total} habits`}
        onClick={() => onSelect(blockId)}
        className={`relative grid ${cell} place-items-center rounded-lg border transition-colors duration-200 ${
          isActive ? 'border-transparent bg-accent/10' : 'border-line bg-cell hover:border-block/70'
        }`}
        style={{ opacity: isActive ? 1 : 0.62 + (total > 0 ? filled / total : 0) * 0.38 }}
      >
        {isActive && (
          <motion.span
            layoutId="minimap-active"
            className="absolute inset-0 rounded-lg shadow-[inset_0_0_0_1.5px_rgb(var(--accent)),0_0_14px_rgb(var(--accent)/calc(var(--glow)*0.8))]"
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
          />
        )}
        <span className={`relative grid ${dotCols} gap-[3px]`}>
          {isCenter && (
            <span className="h-[5px] w-[5px] rounded-full bg-accent" />
          )}
          {dots.slice(0, isCenter ? 8 : 9).map((f, i) => (
            <span
              key={i}
              className={`h-[5px] w-[5px] rounded-full transition-colors ${
                f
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

  // 1–3 pillars: compact 2×2 MiniMap matching Overview
  if (P <= 3) {
    return (
      <div className="grid shrink-0 grid-cols-2 gap-1.5" role="tablist" aria-label="Block navigator">
        {renderTile(4, 'Core goal', true, -1)}
        {Array.from({ length: P }, (_, pIdx) => {
          const blockId = IDX_TO_POS[pIdx]
          const label = grid.pillars[pIdx]?.title || `Pillar ${pIdx + 1}`
          return renderTile(blockId, label, false, pIdx)
        })}
        {Array.from({ length: Math.max(0, 3 - P) }, (_, idx) => (
          <span key={`map-empty-2x2-${idx}`} aria-hidden className={`block ${cell} rounded-lg bg-surface/30`} />
        ))}
      </div>
    )
  }

  // 4–8 pillars: symmetrical 3×3 MiniMap with quiet empty corners
  return (
    <div className="grid shrink-0 grid-cols-3 gap-1.5" role="tablist" aria-label="Block navigator">
      {Array.from({ length: 9 }, (_, slot) => {
        if (slot === 4) return renderTile(4, 'Core goal', true, -1)
        const pIdx = slotToPillarIndex(P, slot)
        if (pIdx !== -1) {
          const blockId = IDX_TO_POS[pIdx]
          const label = grid.pillars[pIdx]?.title || `Pillar ${pIdx + 1}`
          return renderTile(blockId, label, false, pIdx)
        }
        return <span key={`map-empty-${slot}`} aria-hidden className={`block ${cell} rounded-lg bg-surface/30`} />
      })}
    </div>
  )
}
