import { memo, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus, Star } from 'lucide-react'
import type { CellRef } from '../types/grid'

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
  /** When false the tile is purely visual (e.g. mobile Bird's-Eye navigation mode). */
  interactive?: boolean
  className?: string
}

function HabitTileBase({ cell, size, controller, interactive = true, className = '' }: HabitTileProps) {
  const editing = interactive && controller.editingKey === cell.key
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const empty = !cell.text.trim()
  const dim = controller.dimOthers && cell.kind === 'habit' && !cell.isFocus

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
          maxLength={80}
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

      {/* Focus marker */}
      <AnimatePresence>
        {cell.isFocus && !editing && (
          <motion.span
            key="star"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 26 }}
            className={`pointer-events-none absolute text-accent ${
              size === 'sm' ? 'right-[0.35em] top-[0.35em]' : size === 'md' ? 'right-1.5 top-1.5' : 'right-2 top-2'
            }`}
            aria-hidden
          >
            {size === 'sm' ? (
              <span className="block h-[0.42em] w-[0.42em] rounded-full bg-accent shadow-[0_0_6px_rgb(var(--accent)/0.9)]" />
            ) : (
              <Star className={size === 'md' ? 'h-3 w-3 fill-current' : 'h-3.5 w-3.5 fill-current'} />
            )}
          </motion.span>
        )}
      </AnimatePresence>

      {/* Focus toggle while editing */}
      {editing && cell.focusable && (
        <button
          type="button"
          title={cell.isFocus ? 'Remove focus highlight' : 'Mark as focus habit'}
          aria-label={cell.isFocus ? 'Remove focus highlight' : 'Mark as focus habit'}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => controller.onToggleFocus(cell)}
          className={`absolute z-10 grid place-items-center rounded-full border transition ${
            size === 'sm' ? 'right-0.5 top-0.5 h-5 w-5' : size === 'md' ? 'right-1 top-1 h-6 w-6' : 'right-1.5 top-1.5 h-8 w-8'
          } ${
            cell.isFocus
              ? 'border-accent bg-accent text-on-accent'
              : 'border-line bg-raised text-muted hover:border-accent hover:text-accent'
          }`}
        >
          <Star className={size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-3.5 w-3.5' : 'h-4 w-4'} fill={cell.isFocus ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  )
}

export const HabitTile = memo(HabitTileBase)
