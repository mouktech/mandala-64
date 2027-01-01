import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Grid2x2,
  Grid3x3,
  HardDrive,
  Info,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  Redo2,
  Share,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { SIZE_PRESETS, THEME_OPTIONS, type ViewMode } from '../types/grid'
import { filledCount, type MandalaStore } from '../hooks/useMandalaStore'
import { useIsDesktop, useMediaQuery } from '../hooks/useMediaQuery'

export interface ToastOptions {
  undoable?: boolean
}

interface Props {
  store: MandalaStore
  view: ViewMode
  onViewChange: (v: ViewMode) => void
  highlightMode: boolean
  onHighlightMode: (v: boolean) => void
  dimOthers: boolean
  onDimOthers: (v: boolean) => void
  focusCount: number
  switcherOpen: boolean
  onSwitcherOpenChange: (open: boolean) => void
  onNewGrid: () => void
  onNewGridFromSwitcher: () => void
  onOpenAI: () => void
  onOpenExport: () => void
  onOpenAbout: () => void
  onOpenBackup: () => void
  onToast: (msg: string, opts?: ToastOptions) => void
}

function useDismiss(ref: RefObject<HTMLElement | null>, active: boolean, close: () => void) {
  useEffect(() => {
    if (!active) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [ref, active, close])
}

/**
 * Responsive popover:
 * - On mobile (< 640px): renders as a centered bottom-sheet modal (never clips off left/right edges).
 * - On >= 640px: renders as an anchored dropdown aligned safely within viewport bounds.
 */
function ResponsivePopover({
  open,
  onClose,
  title,
  subtitle,
  align = 'left',
  desktopClassName = '',
  id,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  align?: 'left' | 'right'
  desktopClassName?: string
  id?: string
  children: ReactNode
}) {
  const isSm = useMediaQuery('(min-width: 640px)')

  useEffect(() => {
    if (!open || isSm) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, isSm, onClose])

  if (isSm) {
    return (
      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className={`panel absolute top-[calc(100%+8px)] z-50 max-h-[80dvh] overflow-y-auto overflow-x-hidden ${
              align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
            } ${desktopClassName}`}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    )
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          id={id}
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto p-4"
        >
          <motion.div
            className="fixed inset-0 bg-black/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="panel relative mx-auto flex max-h-[85dvh] w-full max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl"
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-[14px] font-bold text-ink">{title}</h3>
                {subtitle && <p className="text-[11.5px] text-muted">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="btn btn-ghost -mr-1.5 h-8 w-8 shrink-0 px-0"
                aria-label={`Close ${title}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-[max(8px,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function SizeBadge({ pillars, habits }: { pillars: number; habits: number }) {
  const isClassic = pillars === 8 && habits === 8
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-[3px] text-[10px] font-bold uppercase leading-none tracking-[0.06em] tabular-nums ${
        isClassic ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-cell text-muted'
      }`}
    >
      {isClassic ? <Grid3x3 className="h-2.5 w-2.5" /> : <Grid2x2 className="h-2.5 w-2.5" />}
      {pillars}×{habits}
    </span>
  )
}

/* ───────────────────────── Grid switcher (history-backed) ───────────────────────── */

function GridSwitcher({
  store,
  open,
  onOpenChange,
  onNewGridFromSwitcher,
  onToast,
}: {
  store: MandalaStore
  open: boolean
  onOpenChange: (open: boolean) => void
  onNewGridFromSwitcher: () => void
  onToast: (msg: string, opts?: ToastOptions) => void
}) {
  const [renaming, setRenaming] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [prevOpen, setPrevOpen] = useState(open)
  const ref = useRef<HTMLDivElement>(null)
  const isSm = useMediaQuery('(min-width: 640px)')

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) setRenaming(null)
  }

  const close = () => {
    setRenaming(null)
    onOpenChange(false)
  }
  useDismiss(ref, open && isSm, close)
  const { active, grids } = store

  const startRename = (id: string, title: string) => {
    setRenaming(id)
    setDraft(title)
  }
  const commitRename = () => {
    if (renaming && draft.trim()) store.renameGrid(renaming, draft.trim())
    setRenaming(null)
  }

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        id="grid-switcher"
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="group flex h-10 min-w-0 max-w-full items-center gap-1.5 rounded-xl border border-transparent px-1.5 transition hover:border-line hover:bg-raised/60 sm:gap-2 sm:px-2.5"
      >
        <span className="min-w-0 truncate text-[14px] font-bold tracking-[-0.015em] text-ink sm:text-[15px]">{active.title}</span>
        <span className="hidden sm:inline-flex">
          <SizeBadge pillars={active.activePillarCount} habits={active.habitsPerPillar} />
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <ResponsivePopover
        open={open}
        onClose={close}
        id="grid-switcher-popover"
        title="Your Charts"
        subtitle="Saved locally on this device"
        align="left"
        desktopClassName="w-[min(360px,calc(100vw-2rem))]"
      >
        <div className="hidden items-center justify-between px-3.5 pb-2 pt-3 sm:flex">
          <span className="label-xs">Your charts · saved on this device</span>
        </div>
        <ul className="max-h-[46vh] overflow-y-auto px-1.5 py-1.5 sm:pt-0" role="menu">
          {grids.map((g) => {
            const isActive = g.id === active.id
            const { filled, total } = filledCount(g)
            return (
              <li key={g.id} className={`group/item rounded-xl ${isActive ? 'bg-accent/[0.07]' : 'hover:bg-ink/[0.04]'}`}>
                {renaming === g.id ? (
                  <div className="flex items-center gap-1.5 p-1.5">
                    <input
                      autoFocus
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename()
                        if (e.key === 'Escape') {
                          e.stopPropagation()
                          setRenaming(null)
                        }
                      }}
                      className="field py-1.5 text-[13px]"
                      aria-label="Chart name"
                    />
                    <button type="button" className="btn btn-accent h-8 w-8 shrink-0 px-0" onClick={commitRename} aria-label="Save name">
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        store.selectGrid(g.id)
                        close()
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2.5 text-left"
                    >
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? 'bg-accent shadow-[0_0_8px_rgb(var(--accent))]' : 'bg-line'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{g.title}</span>
                        <span className="mt-1 flex items-center gap-2">
                          <SizeBadge pillars={g.activePillarCount} habits={g.habitsPerPillar} />
                          <span className="h-1 w-14 overflow-hidden rounded-full bg-line">
                            <span className="block h-full rounded-full bg-accent" style={{ width: `${total ? (filled / total) * 100 : 0}%` }} />
                          </span>
                          <span className="text-[11px] tabular-nums text-muted">
                            {filled}/{total} habits
                          </span>
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center pr-1.5 opacity-100 transition-opacity lg:opacity-0 lg:group-hover/item:opacity-100">
                      <button type="button" title="Rename" aria-label={`Rename ${g.title}`} className="btn btn-ghost h-8 w-8 px-0" onClick={() => startRename(g.id, g.title)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate"
                        aria-label={`Duplicate ${g.title}`}
                        className="btn btn-ghost h-8 w-8 px-0"
                        onClick={() => {
                          store.duplicateGrid(g.id)
                          onToast('Chart duplicated')
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        aria-label={`Delete ${g.title}`}
                        className="btn btn-ghost h-8 w-8 px-0 hover:!text-accent"
                        onClick={() => {
                          store.deleteGrid(g.id)
                          onToast(`Deleted “${g.title}”`, { undoable: true })
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <div className="border-t border-line bg-surface/60 p-1.5">
          <button
            type="button"
            id="new-grid-btn"
            className="btn btn-ghost w-full justify-start text-ink"
            onClick={onNewGridFromSwitcher}
          >
            <Plus className="h-4 w-4 text-accent" /> New Chart & Examples
          </button>
        </div>
      </ResponsivePopover>
    </div>
  )
}

/* ───────────────────────── Customize Size popover / mobile sheet ───────────────────────── */

function SizeMenu({ store, onToast }: Pick<Props, 'store' | 'onToast'>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const isSm = useMediaQuery('(min-width: 640px)')
  const isDesktop = useIsDesktop()

  const close = () => setOpen(false)
  useDismiss(ref, open && isSm, close)

  const P = store.active.activePillarCount
  const H = store.active.habitsPerPillar

  const applySize = (nextP: number, nextH: number, label?: string) => {
    const { droppedContent } = store.setGridSize(nextP, nextH)
    if (droppedContent) {
      onToast(`Shrunk to ${nextP}×${nextH} (snapshot saved)`, { undoable: true })
    } else if (label) {
      onToast(`Grid set to ${label} (${nextP}×${nextH})`)
    }
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        id="size-menu-btn"
        type="button"
        title="Customize grid size (pillars × habits)"
        aria-label="Customize grid size"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-outline h-9 gap-1 px-1.5 text-[11.5px] sm:gap-1.5 sm:px-2.5 sm:text-[13px]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
        <span className="hidden sm:inline">Size</span>
        <span className="tabular-nums text-[11px] text-muted sm:text-[12px]">
          {P}×{H}
        </span>
      </button>

      <ResponsivePopover
        open={open}
        onClose={close}
        id="size-menu-popover"
        title="Customize Grid Size"
        subtitle={`${P} pillars × ${H} habits = ${P * H} habits`}
        align={isDesktop ? 'right' : 'left'}
        desktopClassName="w-[308px]"
      >
        <div className="p-3.5 sm:p-3">
          <div className="mb-2 hidden items-center justify-between sm:flex">
            <span className="label-xs">Customize Size</span>
            <span className="text-[11px] font-bold tabular-nums text-accent">{P * H} habits</span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-1.5">
            {SIZE_PRESETS.map((preset) => {
              const active = P === preset.pillars && H === preset.habits
              return (
                <button
                  key={preset.id}
                  id={`quick-size-${preset.id}`}
                  type="button"
                  onClick={() => applySize(preset.pillars, preset.habits, preset.name)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition sm:px-2.5 sm:py-2 ${
                    active ? 'border-accent/60 bg-accent/10 text-ink' : 'border-line bg-cell text-muted hover:border-block/60 hover:text-ink'
                  }`}
                >
                  <span className="block text-[13px] font-bold text-ink sm:text-[12.5px]">{preset.name}</span>
                  <span className="block text-[11.5px] tabular-nums text-muted sm:text-[11px]">
                    {preset.pillars}×{preset.habits} · {preset.total}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-3.5 space-y-3 border-t border-line pt-3.5 sm:mt-3 sm:space-y-2.5 sm:pt-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[12.5px] font-semibold sm:mb-1 sm:text-[12px]">
                <span className="text-muted">Pillars</span>
                <div className="flex items-center gap-2 sm:gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease pillars"
                    disabled={P <= 2}
                    onClick={() => applySize(P - 1, H)}
                    className="grid h-7 w-7 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block disabled:opacity-40 sm:h-6 sm:w-6"
                  >
                    <Minus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                  <span className="w-5 text-center tabular-nums text-ink">{P}</span>
                  <button
                    type="button"
                    aria-label="Increase pillars"
                    disabled={P >= 8}
                    onClick={() => applySize(P + 1, H)}
                    className="grid h-7 w-7 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block disabled:opacity-40 sm:h-6 sm:w-6"
                  >
                    <Plus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                value={Math.max(2, P)}
                onChange={(e) => applySize(Number(e.target.value), H)}
                className="w-full accent-[rgb(var(--accent))]"
                aria-label="Pillars slider"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[12.5px] font-semibold sm:mb-1 sm:text-[12px]">
                <span className="text-muted">Habits / pillar</span>
                <div className="flex items-center gap-2 sm:gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease habits per pillar"
                    disabled={H <= 2}
                    onClick={() => applySize(P, H - 1)}
                    className="grid h-7 w-7 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block disabled:opacity-40 sm:h-6 sm:w-6"
                  >
                    <Minus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                  <span className="w-5 text-center tabular-nums text-ink">{H}</span>
                  <button
                    type="button"
                    aria-label="Increase habits per pillar"
                    disabled={H >= 8}
                    onClick={() => applySize(P, H + 1)}
                    className="grid h-7 w-7 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block disabled:opacity-40 sm:h-6 sm:w-6"
                  >
                    <Plus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                value={H}
                onChange={(e) => applySize(P, Number(e.target.value))}
                className="w-full accent-[rgb(var(--accent))]"
                aria-label="Habits per pillar slider"
              />
            </div>

            <p className="text-[11.5px] leading-snug text-muted sm:text-[11px]">
              Shrinking hides slots safely — nothing you typed is ever deleted, and a local snapshot is saved first.
            </p>

            <button type="button" onClick={close} className="btn btn-accent mt-1 w-full sm:hidden">
              Done
            </button>
          </div>
        </div>
      </ResponsivePopover>
    </div>
  )
}

/* ───────────────────────── Compact More (⋯) menu ───────────────────────── */

function MoreMenu({
  store,
  onNewGrid,
  onOpenAI,
  onOpenBackup,
  onOpenAbout,
}: Pick<Props, 'store' | 'onNewGrid' | 'onOpenAI' | 'onOpenBackup' | 'onOpenAbout'>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const isSm = useMediaQuery('(min-width: 640px)')

  const close = () => setOpen(false)
  useDismiss(ref, open && isSm, close)

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        id="more-menu-btn"
        type="button"
        title="More options (Fill with AI, Templates, Theme, About)"
        aria-label="More options"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-outline h-9 w-9 px-0"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      <ResponsivePopover
        open={open}
        onClose={close}
        id="more-menu-popover"
        title="Menu"
        align="right"
        desktopClassName="w-64"
      >
        <div className="p-2 sm:p-1.5">
          <div className="space-y-0.5">
            <button
              type="button"
              id="fill-ai-btn"
              onClick={() => {
                close()
                onOpenAI()
              }}
              className="btn btn-ghost w-full justify-start text-ink"
            >
              <Sparkles className="h-4 w-4 text-accent" />
              Fill with AI
            </button>
            <button
              type="button"
              id="more-templates-btn"
              onClick={() => {
                close()
                onNewGrid()
              }}
              className="btn btn-ghost w-full justify-start text-ink"
            >
              <Plus className="h-4 w-4 text-muted" />
              New Chart & Templates
            </button>
            <button
              type="button"
              id="more-backup-btn"
              onClick={() => {
                close()
                onOpenBackup()
              }}
              className="btn btn-ghost w-full justify-start text-ink"
            >
              <HardDrive className="h-4 w-4 text-muted" />
              Backup & Restore (.json)
            </button>
          </div>

          <div className="my-2 border-t border-line px-1.5 pt-2.5">
            <p className="label-xs mb-2">Theme</p>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_OPTIONS.map((t) => {
                const active = t.id === store.active.theme
                return (
                  <button
                    key={t.id}
                    id={`theme-${t.id}`}
                    type="button"
                    onClick={() => store.setTheme(t.id)}
                    className={`rounded-lg border p-1.5 text-left transition ${
                      active ? 'border-accent/60 bg-accent/10' : 'border-line bg-cell hover:border-block/60'
                    }`}
                  >
                    <span className="flex h-5 overflow-hidden rounded border border-line">
                      <span className="flex-[2]" style={{ background: t.swatch[0] }} />
                      <span className="flex-1" style={{ background: t.swatch[2] }} />
                    </span>
                    <span className="mt-1 block truncate text-[10.5px] font-semibold text-ink">
                      {t.label.replace('Minimal ', '')}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-2 border-t border-line pt-1.5">
            <button
              type="button"
              id="about-btn"
              onClick={() => {
                close()
                onOpenAbout()
              }}
              className="btn btn-ghost w-full justify-start text-ink"
            >
              <Info className="h-4 w-4 text-muted" />
              About Mandala 64
            </button>
          </div>
        </div>
      </ResponsivePopover>
    </div>
  )
}

/* ───────────────────────── Top bar ───────────────────────── */

export function TopBar(props: Props) {
  const {
    store,
    view,
    onViewChange,
    highlightMode,
    onHighlightMode,
    dimOthers,
    onDimOthers,
    focusCount,
    switcherOpen,
    onSwitcherOpenChange,
    onNewGridFromSwitcher,
    onOpenExport,
    onOpenBackup,
  } = props
  const isClassic = store.active.activePillarCount === 8 && store.active.habitsPerPillar === 8

  return (
    <header className="sticky top-0 z-30 w-full border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2.5 sm:px-5 lg:flex-nowrap lg:gap-2.5">
        {/* Brand */}
        <div className="order-1 flex shrink-0 items-center gap-2 pr-0.5 sm:gap-2.5 sm:pr-1" title="Mandala 64 · Harada Method">
          <span className="grid h-8 w-8 grid-cols-3 gap-[2px] rounded-[9px] border border-line bg-raised p-[5px]" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={`rounded-[1.5px] ${i === 4 ? 'bg-accent' : 'bg-block/50'}`} />
            ))}
          </span>
          <span className="hidden font-display text-[22px] leading-none tracking-[-0.01em] text-ink xl:inline">Mandala</span>
        </div>

        {/* Chart Title / Switcher */}
        <div className="order-2 min-w-0 flex-1 lg:flex-initial">
          <GridSwitcher
            store={store}
            open={switcherOpen}
            onOpenChange={onSwitcherOpenChange}
            onNewGridFromSwitcher={onNewGridFromSwitcher}
            onToast={props.onToast}
          />
        </div>

        {/* Primary Right Actions: Backup · Export · More (⋯) */}
        <div className="order-3 flex shrink-0 items-center gap-1.5 lg:order-5">
          <button
            type="button"
            id="backup-btn"
            onClick={onOpenBackup}
            className="btn btn-outline px-2 sm:px-2.5"
            title="Backup & Restore (.json)"
            aria-label="Backup"
          >
            <HardDrive className="h-4 w-4 text-muted" />
            <span className="hidden sm:inline">Backup</span>
          </button>

          <button type="button" id="export-btn" onClick={onOpenExport} className="btn btn-accent px-3">
            <Share className="h-4 w-4" />
            <span>Export</span>
          </button>

          <MoreMenu
            store={store}
            onNewGrid={props.onNewGrid}
            onOpenAI={props.onOpenAI}
            onOpenBackup={props.onOpenBackup}
            onOpenAbout={props.onOpenAbout}
          />
        </div>

        {/* View · Size · Undo/Redo · Focus · Dim controls (second row on mobile/tablet) */}
        <div className="order-4 flex w-full min-w-0 items-center gap-1 sm:gap-1.5 lg:ml-auto lg:w-auto">
          <div className="relative flex h-9 shrink-0 rounded-xl border border-line bg-cell p-[3px]" role="tablist" aria-label="View">
            {(
              [
                { id: 'focus', label: 'Focus', icon: Grid2x2 },
                { id: 'full', label: isClassic ? 'Full 9×9' : 'Overview', icon: Grid3x3 },
              ] as const
            ).map((v) => {
              const active = view === v.id
              const Icon = v.icon
              return (
                <button
                  key={v.id}
                  id={`view-${v.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onViewChange(v.id)}
                  className={`relative flex items-center gap-1 rounded-[9px] px-1.5 text-[11.5px] font-bold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-[12.5px] ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
                >
                  {active && (
                    <motion.span
                      layoutId="view-pill"
                      className="absolute inset-0 rounded-[9px] border border-line bg-raised shadow-sm"
                      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                    />
                  )}
                  <Icon className="relative hidden h-3.5 w-3.5 xs:block" />
                  <span className="relative whitespace-nowrap">{v.label}</span>
                </button>
              )
            })}
          </div>

          <SizeMenu store={store} onToast={props.onToast} />

          {/* Visible Undo / Redo pill (compact at 360px) */}
          <div
            className="flex h-9 shrink-0 items-center overflow-hidden rounded-xl border border-line bg-raised/60"
            role="group"
            aria-label="History controls"
          >
            <button
              type="button"
              id="undo-btn"
              disabled={!store.canUndo}
              onClick={() => store.undo()}
              title="Undo (Ctrl/Cmd + Z)"
              aria-label="Undo"
              className="grid h-full w-7 place-items-center text-ink transition hover:bg-ink/[0.06] disabled:pointer-events-none disabled:opacity-35 sm:w-8"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <span className="h-4 w-px bg-line" aria-hidden />
            <button
              type="button"
              id="redo-btn"
              disabled={!store.canRedo}
              onClick={() => store.redo()}
              title="Redo (Ctrl/Cmd + Shift + Z)"
              aria-label="Redo"
              className="grid h-full w-7 place-items-center text-ink transition hover:bg-ink/[0.06] disabled:pointer-events-none disabled:opacity-35 sm:w-8"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="mx-0.5 hidden h-5 w-px bg-line xl:block" />

          <button
            type="button"
            id="highlight-toggle"
            onClick={() => onHighlightMode(!highlightMode)}
            aria-pressed={highlightMode}
            title="Highlight Focus: tap tiles to star your most important habits"
            className={`btn shrink-0 gap-1 border px-1.5 text-[11.5px] sm:gap-1.5 sm:px-2.5 sm:text-[13px] ${highlightMode ? 'btn-on' : 'btn-outline'}`}
          >
            <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill={highlightMode ? 'currentColor' : 'none'} />
            <span className="tabular-nums" aria-live="polite">
              {focusCount}
              <span className="hidden sm:inline"> Focus</span>
            </span>
          </button>

          <button
            type="button"
            id="dim-toggle"
            onClick={() => onDimOthers(!dimOthers)}
            aria-pressed={dimOthers}
            title="Dim Others: fade non-focus habits to 30%"
            className={`btn ml-auto shrink-0 border px-1.5 sm:px-2.5 lg:ml-0 ${dimOthers ? 'btn-on' : 'btn-outline'}`}
          >
            {dimOthers ? <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            <span className="hidden sm:inline">Dim</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {highlightMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-accent/20 bg-accent/[0.06]"
          >
            <p className="mx-auto flex max-w-[1680px] items-center gap-2 px-4 py-1.5 text-[12px] font-semibold text-accent sm:px-6">
              <Star className="h-3.5 w-3.5 shrink-0 fill-current" />
              <span className="min-w-0 truncate">Highlight mode — tap any habit to star it.</span>
              <button type="button" onClick={() => onHighlightMode(false)} className="ml-auto shrink-0 underline-offset-2 hover:underline">
                Done
              </button>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
