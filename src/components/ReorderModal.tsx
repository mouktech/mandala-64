import { ArrowDown, ArrowLeftRight, ArrowUp, GripVertical } from 'lucide-react'
import type { MandalaGrid } from '../types/grid'
import { ModalShell } from './ModalShell'

export type ReorderTarget =
  | { type: 'habit'; pillarIndex: number; habitIndex: number }
  | { type: 'pillar'; pillarIndex: number }
  | null

interface Props {
  target: ReorderTarget
  grid: MandalaGrid
  onClose: () => void
  onMoveHabitStep: (pillarIndex: number, habitIndex: number, delta: -1 | 1) => void
  onMoveHabitToPillar: (fromPillar: number, fromHabit: number, toPillar: number) => void
  onMovePillarStep: (pillarIndex: number, delta: -1 | 1) => void
}

/** Accessible keyboard & screen-reader reorder menu for habits and pillars (alternative to drag-and-drop). */
export function ReorderModal({
  target,
  grid,
  onClose,
  onMoveHabitStep,
  onMoveHabitToPillar,
  onMovePillarStep,
}: Props) {
  const isHabit = target?.type === 'habit'
  const isPillar = target?.type === 'pillar'

  const pillarIdx = target?.pillarIndex ?? 0
  const habitIdx = isHabit ? target.habitIndex : -1
  const pillar = grid.pillars[pillarIdx]
  const habit = isHabit && pillar ? pillar.habits[habitIdx] : null

  const title = !target
    ? ''
    : isHabit
      ? `Reorder Habit ${habitIdx + 1}`
      : `Reorder Pillar ${pillarIdx + 1}`

  const subtitle = !target
    ? undefined
    : isHabit
      ? habit?.text.trim()
        ? `“${habit.text.trim()}” in ${pillar?.title.trim() || `Pillar ${pillarIdx + 1}`}`
        : `Empty slot in ${pillar?.title.trim() || `Pillar ${pillarIdx + 1}`}`
      : pillar?.title.trim() || `Pillar ${pillarIdx + 1}`

  const canMoveUp = isHabit ? habitIdx > 0 : isPillar ? pillarIdx > 0 : false
  const canMoveDown = isHabit
    ? habitIdx < grid.habitsPerPillar - 1
    : isPillar
      ? pillarIdx < grid.activePillarCount - 1
      : false

  const otherPillars = isHabit
    ? Array.from({ length: grid.activePillarCount }, (_, idx) => ({
        idx,
        label: grid.pillars[idx]?.title.trim() || `Pillar ${idx + 1}`,
      })).filter((p) => p.idx !== pillarIdx)
    : []

  return (
    <ModalShell
      open={!!target}
      onClose={onClose}
      id="reorder-modal"
      icon={<GripVertical className="h-4 w-4" />}
      title={title}
      subtitle={subtitle}
      maxWidth="max-w-md"
    >
      {target && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="reorder-move-up-btn"
              disabled={!canMoveUp}
              onClick={() => {
                if (isHabit) onMoveHabitStep(pillarIdx, habitIdx, -1)
                else onMovePillarStep(pillarIdx, -1)
                onClose()
              }}
              className="btn btn-outline h-10 w-full"
            >
              <ArrowUp className="h-4 w-4 text-accent" />
              Move up
            </button>
            <button
              type="button"
              id="reorder-move-down-btn"
              disabled={!canMoveDown}
              onClick={() => {
                if (isHabit) onMoveHabitStep(pillarIdx, habitIdx, 1)
                else onMovePillarStep(pillarIdx, 1)
                onClose()
              }}
              className="btn btn-outline h-10 w-full"
            >
              <ArrowDown className="h-4 w-4 text-accent" />
              Move down
            </button>
          </div>

          {isHabit && otherPillars.length > 0 && (
            <div className="rounded-xl border border-line bg-cell p-3.5">
              <div className="mb-2 flex items-center gap-1.5">
                <ArrowLeftRight className="h-3.5 w-3.5 text-accent" />
                <p className="label-xs">Move to pillar</p>
              </div>
              <p className="mb-2.5 text-[11.5px] leading-snug text-muted">
                Moves into the first empty slot, or swaps with the last slot if full. Star state travels with the habit.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {otherPillars.map((p) => (
                  <button
                    key={p.idx}
                    type="button"
                    id={`reorder-to-pillar-${p.idx}`}
                    onClick={() => {
                      onMoveHabitToPillar(pillarIdx, habitIdx, p.idx)
                      onClose()
                    }}
                    className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink transition hover:border-accent/60 hover:bg-accent/10 hover:text-accent"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </ModalShell>
  )
}
