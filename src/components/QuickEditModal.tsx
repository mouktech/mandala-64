import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeftRight, ArrowUp, Check, Lightbulb, Maximize2, Pencil, Star } from 'lucide-react'
import type { CellRef, MandalaGrid } from '../types/grid'
import { ModalShell } from './ModalShell'

interface Props {
  cell: CellRef | null
  grid: MandalaGrid
  pillarTitle?: string
  suggestions?: string[]
  onSave: (cell: CellRef, text: string, isFocus: boolean) => void
  onClose: () => void
  onZoomBlock?: (block: number) => void
  onMoveHabitStep: (pillarIndex: number, habitIndex: number, delta: -1 | 1) => void
  onMoveHabitToPillar: (fromPillar: number, fromHabit: number, toPillar: number) => void
  onMovePillarStep: (pillarIndex: number, delta: -1 | 1) => void
}

export function QuickEditModal({
  cell,
  grid,
  pillarTitle,
  suggestions = [],
  onSave,
  onClose,
  onZoomBlock,
  onMoveHabitStep,
  onMoveHabitToPillar,
  onMovePillarStep,
}: Props) {
  const [prevKey, setPrevKey] = useState<string | null>(cell?.key ?? null)
  const [draft, setDraft] = useState(cell?.text ?? '')
  const [isFocus, setIsFocus] = useState(cell?.isFocus ?? false)
  const inputRef = useRef<HTMLInputElement>(null)

  const currentKey = cell?.key ?? null
  if (prevKey !== currentKey) {
    setPrevKey(currentKey)
    setDraft(cell?.text ?? '')
    setIsFocus(cell?.isFocus ?? false)
  }

  useEffect(() => {
    if (!cell) return
    const t = window.setTimeout(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }, 60)
    return () => window.clearTimeout(t)
  }, [cell])

  const heading = !cell
    ? ''
    : cell.kind === 'center'
      ? 'Core Goal'
      : cell.kind === 'pillar'
        ? `Pillar ${cell.pillarIndex + 1}`
        : `Habit ${cell.habitIndex + 1}`

  const subtitle = !cell
    ? undefined
    : cell.kind === 'center'
      ? 'Your central ambition at the heart of the Mandala.'
      : cell.kind === 'pillar'
        ? 'Updates live in both the center hub and outer block.'
        : pillarTitle?.trim()
          ? `Inside “${pillarTitle.trim()}”`
          : `Inside Pillar ${cell.pillarIndex + 1}`

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cell) return
    const cleaned = draft.replace(/\n/g, ' ').trim()
    onSave(cell, cleaned, cleaned.length > 0 ? isFocus : false)
    onClose()
  }

  const hasText = draft.trim().length > 0
  const effectiveFocus = hasText && isFocus

  const isHabit = cell?.kind === 'habit'
  const isPillar = cell?.kind === 'pillar'
  const canMoveUp = isHabit ? cell.habitIndex > 0 : isPillar ? cell.pillarIndex > 0 : false
  const canMoveDown = isHabit
    ? cell.habitIndex < grid.habitsPerPillar - 1
    : isPillar
      ? cell.pillarIndex < grid.activePillarCount - 1
      : false
  const otherPillars =
    isHabit && cell
      ? Array.from({ length: grid.activePillarCount }, (_, idx) => ({
          idx,
          label: grid.pillars[idx]?.title.trim() || `Pillar ${idx + 1}`,
        })).filter((p) => p.idx !== cell.pillarIndex)
      : []

  return (
    <ModalShell
      open={!!cell}
      onClose={onClose}
      id="quick-edit-modal"
      icon={<Pencil className="h-4 w-4" />}
      title={heading}
      subtitle={subtitle}
      maxWidth="max-w-md"
      footer={
        <div className="flex w-full items-center gap-2">
          {cell && onZoomBlock && (
            <button
              type="button"
              id="quick-edit-zoom-btn"
              onClick={() => onZoomBlock(cell.block)}
              className="btn btn-outline mr-auto h-9 px-2.5 text-[12px]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Focus Block
            </button>
          )}
          <button type="button" className="btn btn-ghost ml-auto h-9" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="quick-edit-form" id="quick-edit-save-btn" className="btn btn-accent h-9 px-4">
            <Check className="h-4 w-4" />
            Save
          </button>
        </div>
      }
    >
      {cell && (
        <form id="quick-edit-form" onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="flex items-center justify-between gap-2">
              <span className="label-xs">{cell.kind === 'center' ? 'Goal' : cell.kind === 'pillar' ? 'Pillar Name' : 'Habit'}</span>
              {draft.length >= 45 && (
                <span
                  data-char-counter="quick-edit"
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    draft.length >= 75 ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {draft.length}/80
                </span>
              )}
            </span>
            <input
              ref={inputRef}
              id="quick-edit-input"
              type="text"
              maxLength={80}
              value={draft}
              onChange={(e) => {
                const next = e.target.value
                setDraft(next)
                if (!next.trim()) setIsFocus(false)
              }}
              placeholder={cell.placeholder}
              className="field mt-2 py-3 text-[16px] leading-snug"
            />
          </label>

          {cell.focusable && (
            <button
              type="button"
              id="quick-edit-star-btn"
              aria-pressed={effectiveFocus}
              disabled={!hasText}
              onClick={() => hasText && setIsFocus((v) => !v)}
              className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                effectiveFocus
                  ? 'border-accent/60 bg-accent/10 text-accent'
                  : 'border-line bg-cell text-ink hover:border-block/60'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Star className="h-4 w-4 shrink-0" fill={effectiveFocus ? 'currentColor' : 'none'} />
                <span>
                  <span className="block text-[13.5px] font-bold">
                    {effectiveFocus ? 'Starred as Focus Habit' : 'Star as Focus Habit'}
                  </span>
                  <span className="block text-[11.5px] text-muted">
                    {hasText
                      ? 'Spotlights this habit on your chart & Focus lock screen'
                      : 'Enter a habit first to star it'}
                  </span>
                </span>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  effectiveFocus ? 'bg-accent text-on-accent' : 'bg-surface text-muted'
                }`}
              >
                {effectiveFocus ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          {cell.kind === 'habit' && suggestions.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-accent" />
                <span className="label-xs">Quick ideas</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setDraft(s)}
                    className="rounded-full border border-line bg-cell px-3 py-1.5 text-[12px] font-semibold text-ink transition hover:border-accent/60 hover:bg-accent/10 hover:text-accent"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(isHabit || isPillar) && (
            <div className="rounded-xl border border-line bg-cell p-3">
              <p className="label-xs mb-2">Reorder</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  id="quick-edit-move-up"
                  disabled={!canMoveUp}
                  onClick={() => {
                    if (isHabit) onMoveHabitStep(cell.pillarIndex, cell.habitIndex, -1)
                    else onMovePillarStep(cell.pillarIndex, -1)
                    onClose()
                  }}
                  className="btn btn-outline h-8 text-[12px]"
                >
                  <ArrowUp className="h-3.5 w-3.5 text-accent" />
                  Move up
                </button>
                <button
                  type="button"
                  id="quick-edit-move-down"
                  disabled={!canMoveDown}
                  onClick={() => {
                    if (isHabit) onMoveHabitStep(cell.pillarIndex, cell.habitIndex, 1)
                    else onMovePillarStep(cell.pillarIndex, 1)
                    onClose()
                  }}
                  className="btn btn-outline h-8 text-[12px]"
                >
                  <ArrowDown className="h-3.5 w-3.5 text-accent" />
                  Move down
                </button>
              </div>
              {isHabit && otherPillars.length > 0 && (
                <div className="mt-2.5 border-t border-line pt-2.5">
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-muted">
                    <ArrowLeftRight className="h-3 w-3 text-accent" />
                    Move to pillar
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {otherPillars.map((p) => (
                      <button
                        key={p.idx}
                        type="button"
                        onClick={() => {
                          onMoveHabitToPillar(cell.pillarIndex, cell.habitIndex, p.idx)
                          onClose()
                        }}
                        className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-accent/60 hover:bg-accent/10 hover:text-accent"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </ModalShell>
  )
}
