import { memo, useEffect, useRef } from 'react'
import { Plus, Star } from 'lucide-react'
import type { CellRef } from '../types/grid'

const MAX_TILE_CHARS = 80
const COUNTER_THRESHOLD = 55

/** Shared interaction controller passed from App to every grid renderer. */
export interface TileController {
  editingKey: string | null
  highlightMode: boolean
  dimOthers: boolean
  onActivate: (cell: CellRef) => void
  onChange: (cell: CellRef, text: string) => void
  onDone: (cell: CellRef) => void
  onNavigate: (cell: CellRef, dir: 1 | -1) => void
  onToggleFocus: (cell: CellRef) => void
}

interface HabitTileProps {
  cell: CellRef
  size: 'sm' | 'md' | 'lg'
  controller: TileController
  /** When false the tile is purely visual (e.g. tablet Bird's-Eye navigation mode). */
  interactive?: boolean
  className?: string
}

function HabitTileBase({ cell, size, controller, interactive = true, className = '' }: HabitTileProps) {
  const editing = interactive && controller.editingKey === cell.key
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const empty = !cell.text.trim()
  const dim = controller.dimOthers && cell.kind === 'habit' && !cell.isFocus
  const charCount = cell.text.length

  useEffect(() => {
    if (!editing) return
    const el = inputRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    const len = el.value.length
    el.setSelectionRange(len, len)
  }, [editing])

  const kindClass = cell.kind === 'center' ? 'tile-center' : cell.kind === 'pillar' ? 'tile-pillar' : ''
  const sizeClass = size === 'sm' ? 't9' : size === 'md' ? 't6' : 't3'
  const classes = [
    'tile group/tile min-w-0 min-h-0 overflow-hidden break-words',
    sizeClass,
    kindClass,
    cell.isFocus ? 'tile-focus' : '',
    dim && !editing ? 'tile-dim' : '',
    editing ? 'tile-editing' : '',
    interactive ? (controller.highlightMode && cell.focusable ? 'cursor-crosshair' : 'cursor-text') : '',
    interactive && !editing && cell.kind === 'habit' ? 'hover:bg-ink/[0.04]' : '',
    className,
  ].join(' ')

  const showPlaceholder = empty && !editing
  const showInteractiveStar = interactive && cell.focusable && !empty

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive && !editing ? 0 : -1}
      aria-label={interactive ? `${cell.kind} ${cell.text || cell.placeholder}${cell.isFocus ? ', focus habit' : ''}` : undefined}
      aria-pressed={cell.focusable && controller.highlightMode ? cell.isFocus : undefined}
      data-cell={cell.key}
      className={classes}
      onClick={interactive && !editing ? () => controller.onActivate(cell) : undefined}
      onKeyDown={
        interactive && !editing
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                controller.onActivate(cell)
              }
            }
          : undefined
      }
    >
      {editing ? (
        <textarea
          ref={inputRef}
          value={cell.text}
          rows={1}
          maxLength={MAX_TILE_CHARS}
          aria-label={`Edit ${cell.placeholder}`}
          placeholder={cell.placeholder}
          className="tile-input placeholder:opacity-50"
          onChange={(e) => controller.onChange(cell, e.target.value.replace(/\n/g, ' '))}
          onBlur={() => controller.onDone(cell)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') {
              e.preventDefault()
              controller.onDone(cell)
              ;(e.currentTarget.closest('[data-cell]') as HTMLElement | null)?.focus({ preventScroll: true })
            } else if (e.key === 'Tab') {
              e.preventDefault()
              controller.onNavigate(cell, e.shiftKey ? -1 : 1)
            }
          }}
        />
      ) : showPlaceholder ? (
        size === 'lg' ? (
          <span
            className={`flex flex-col items-center gap-1 transition-opacity ${
              cell.kind === 'center' ? 'opacity-85 group-hover/tile:opacity-100' : 'opacity-45 group-hover/tile:opacity-75'
            }`}
          >
            {cell.kind !== 'center' && <Plus className="h-[1.05em] w-[1.05em]" strokeWidth={2.25} />}
            <span className="tile-text px-1 text-[0.82em] font-medium">{cell.placeholder}</span>
          </span>
        ) : size === 'md' ? (
          <span
            className={`tile-text px-1 font-medium transition-opacity ${
              cell.kind === 'center' ? 'opacity-90' : 'opacity-40 group-hover/tile:opacity-75'
            }`}
          >
            {cell.placeholder}
          </span>
        ) : cell.kind === 'center' ? (
          <span className="tile-text px-0.5 font-semibold opacity-90">{cell.placeholder}</span>
        ) : cell.kind === 'pillar' ? (
          <span className="tile-text opacity-45 group-hover/tile:opacity-75">{cell.placeholder}</span>
        ) : (
          <Plus
            className="h-[1.3em] w-[1.3em] opacity-0 transition-opacity group-hover/tile:opacity-40"
            strokeWidth={2}
            aria-hidden
          />
        )
      ) : (
        <span className="tile-text">{cell.text}</span>
      )}

      {/* Subtle character counter when approaching max length */}
      {editing && charCount >= COUNTER_THRESHOLD && (
        <span
          data-char-counter={cell.key}
          aria-live="polite"
          className={`pointer-events-none absolute bottom-0.5 left-1 rounded px-1 text-[9.5px] font-bold tabular-nums leading-tight ${
            charCount >= MAX_TILE_CHARS - 5
              ? 'bg-accent/15 text-accent'
              : cell.kind === 'center'
                ? 'bg-black/25 text-on-accent/85'
                : 'bg-raised/85 text-muted'
          }`}
        >
          {charCount}/{MAX_TILE_CHARS}
        </span>
      )}

      {/* Non-interactive visual star marker (e.g. tablet Bird's-Eye) */}
      {!interactive && cell.isFocus && !empty && (
        <span
          className={`pointer-events-none absolute text-accent ${
            size === 'sm' ? 'right-[0.35em] top-[0.35em]' : size === 'md' ? 'right-1.5 top-1.5' : 'right-2 top-2'
          }`}
          aria-hidden
        >
          <Star className={size === 'sm' ? 'h-2.5 w-2.5 fill-current' : 'h-3 w-3 fill-current'} />
        </span>
      )}

      {/* Dedicated top-right Focus Star button (z-10, stopPropagation, never overlaps bottom-right Expand) */}
      {showInteractiveStar && (
        <button
          type="button"
          data-star-btn={cell.key}
          title={cell.isFocus ? 'Remove focus highlight' : 'Mark as focus habit'}
          aria-label={cell.isFocus ? 'Remove focus highlight' : 'Mark as focus habit'}
          aria-pressed={cell.isFocus}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation()
            controller.onToggleFocus(cell)
          }}
          className={`absolute z-10 grid place-items-center rounded-full transition-all duration-150 ${
            size === 'sm'
              ? 'right-0.5 top-0.5 h-5 w-5'
              : size === 'md'
                ? 'right-1 top-1 h-6 w-6'
                : 'right-1.5 top-1.5 h-7 w-7'
          } ${
            cell.isFocus
              ? 'bg-accent/15 text-accent opacity-100 hover:bg-accent/25'
              : editing
                ? 'border border-line bg-raised text-muted opacity-100 hover:border-accent hover:text-accent'
                : 'bg-raised/85 text-muted opacity-0 hover:text-accent focus-visible:opacity-100 group-hover/tile:opacity-100'
          }`}
        >
          <Star
            className={size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-3.5 w-3.5' : 'h-4 w-4'}
            fill={cell.isFocus ? 'currentColor' : 'none'}
          />
        </button>
      )}
    </div>
  )
}

export const HabitTile = memo(HabitTileBase)
