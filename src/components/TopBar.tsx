import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid2x2,
  Grid3x3,
  Pencil,
  Plus,
  Share,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react'
import { THEME_OPTIONS, type ViewMode } from '../types/grid'
import { filledCount, type MandalaStore } from '../hooks/useMandalaStore'

interface Props {
  store: MandalaStore
  view: ViewMode
  onViewChange: (v: ViewMode) => void
  highlightMode: boolean
  onHighlightMode: (v: boolean) => void
  dimOthers: boolean
  onDimOthers: (v: boolean) => void
  focusCount: number
  onNewGrid: () => void
  onOpenAI: () => void
  onOpenExport: () => void
  onToast: (msg: string) => void
}

function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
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
  }, [ref, open, close])
}

function Dropdown({ open, children, align = 'left', className = '' }: { open: boolean; children: ReactNode; align?: 'left' | 'right'; className?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.14 }}
          className={`panel absolute top-[calc(100%+8px)] z-50 overflow-hidden ${align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'} ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export const ModeBadge = ({ mode }: { mode: 'mini' | 'full' }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-[3px] text-[10px] font-bold uppercase leading-none tracking-[0.08em] ${
      mode === 'full' ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-cell text-muted'
    }`}
  >
    {mode === 'full' ? <Grid3x3 className="h-2.5 w-2.5" /> : <Grid2x2 className="h-2.5 w-2.5" />}
    {mode === 'full' ? 'Full 9×9' : 'Mini 3×3'}
  </span>
)

/* ───────────────────────── Grid switcher ───────────────────────── */

function GridSwitcher({ store, onNewGrid, onToast }: Pick<Props, 'store' | 'onNewGrid' | 'onToast'>) {
  const [open, setOpen] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useDismiss(ref, open, () => {
    setOpen(false)
    setRenaming(null)
  })
  const { active, grids } = store

  const startRename = (id: string, title: string) => {
    setRenaming(id)
    setDraft(title)
  }
  const commitRename = () => {
    if (renaming && draft.trim()) store.renameGrid(renaming, draft.trim())
    setRenaming(null)
  }

  const onImport = async (file?: File) => {
    if (!file) return
    try {
      const n = store.importBackup(await file.text())
      onToast(`Imported ${n} grid${n === 1 ? '' : 's'}`)
      setOpen(false)
    } catch {
      onToast('That file isn’t a valid Mandala backup')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        id="grid-switcher"
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="group flex h-10 min-w-0 max-w-full items-center gap-2.5 rounded-xl border border-transparent px-2 transition hover:border-line hover:bg-raised/60 sm:px-2.5"
      >
        <span className="min-w-0 truncate text-[14.5px] font-bold tracking-[-0.015em] text-ink sm:text-[15px]">{active.title}</span>
        <ModeBadge mode={active.mode} />
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <Dropdown open={open} className="w-[min(360px,calc(100vw-24px))]">
        <div className="flex items-center justify-between px-3.5 pb-2 pt-3">
          <span className="label-xs">Your grids · saved on this device</span>
        </div>
        <ul className="max-h-[46vh] overflow-y-auto px-1.5 pb-1.5" role="menu">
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
                      aria-label="Grid name"
                    />
                    <button type="button" className="btn btn-accent h-8 w-8 px-0" onClick={commitRename} aria-label="Save name">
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
                        setOpen(false)
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2.5 text-left"
                    >
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? 'bg-accent shadow-[0_0_8px_rgb(var(--accent))]' : 'bg-line'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{g.title}</span>
                        <span className="mt-1 flex items-center gap-2">
                          <ModeBadge mode={g.mode} />
                          <span className="h-1 w-14 overflow-hidden rounded-full bg-line">
                            <span className="block h-full rounded-full bg-accent" style={{ width: `${(filled / total) * 100}%` }} />
                          </span>
                          <span className="text-[11px] tabular-nums text-muted">
                            {filled}/{total}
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
                          onToast('Grid duplicated')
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
                          if (window.confirm(`Delete “${g.title}”? This can’t be undone.`)) {
                            store.deleteGrid(g.id)
                            onToast('Grid deleted')
                          }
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
            onClick={() => {
              setOpen(false)
              onNewGrid()
            }}
          >
            <Plus className="h-4 w-4 text-accent" /> New Grid
          </button>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" className="btn btn-ghost justify-start" onClick={() => store.exportBackup()}>
              <Download className="h-4 w-4" /> Backup JSON
            </button>
            <button type="button" className="btn btn-ghost justify-start" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> Import JSON
            </button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
        </div>
      </Dropdown>
    </div>
  )
}

/* ───────────────────────── Theme menu ───────────────────────── */

function ThemeMenu({ store }: Pick<Props, 'store'>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  const current = THEME_OPTIONS.find((t) => t.id === store.active.theme)!
  return (
    <div ref={ref} className="relative">
      <button
        id="theme-menu"
        type="button"
        title={`Theme: ${current.label}`}
        aria-label="Change theme"
        onClick={() => setOpen((o) => !o)}
        className="btn btn-outline h-9 gap-1.5 px-2"
      >
        <span className="relative h-4 w-4 overflow-hidden rounded-full border border-block/40" style={{ background: current.swatch[0] }}>
          <span className="absolute bottom-0 right-0 h-2 w-2 rounded-tl-full" style={{ background: current.swatch[2] }} />
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </button>
      <Dropdown open={open} align="right" className="w-52 p-1.5">
        {THEME_OPTIONS.map((t) => (
          <button
            key={t.id}
            id={`theme-${t.id}`}
            type="button"
            onClick={() => {
              store.setTheme(t.id)
              setOpen(false)
            }}
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold text-ink hover:bg-ink/[0.05]"
          >
            <span className="flex h-6 w-9 overflow-hidden rounded-md border border-line">
              <span className="flex-[2]" style={{ background: t.swatch[0] }} />
              <span className="flex-1" style={{ background: t.swatch[2] }} />
            </span>
            <span className="flex-1">{t.label}</span>
            {t.id === current.id && <Check className="h-4 w-4 text-accent" />}
          </button>
        ))}
      </Dropdown>
    </div>
  )
}

/* ───────────────────────── Top bar ───────────────────────── */

export function TopBar(props: Props) {
  const { store, view, onViewChange, highlightMode, onHighlightMode, dimOthers, onDimOthers, focusCount, onOpenAI, onOpenExport } = props
  const isFull = store.active.mode === 'full'

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2.5 sm:px-5 lg:flex-nowrap lg:gap-3">
        {/* Brand */}
        <div className="order-1 flex shrink-0 items-center gap-2.5 pr-1" title="Mandala Chart · Harada Method">
          <span className="grid h-8 w-8 grid-cols-3 gap-[2px] rounded-[9px] border border-line bg-raised p-[5px]" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={`rounded-[1.5px] ${i === 4 ? 'bg-accent' : 'bg-block/50'}`} />
            ))}
          </span>
          <span className="hidden font-display text-[22px] leading-none tracking-[-0.01em] text-ink xl:inline">Mandala</span>
        </div>

        {/* Grid switcher */}
        <div className="order-2 min-w-0 flex-1 lg:flex-initial">
          <GridSwitcher store={store} onNewGrid={props.onNewGrid} onToast={props.onToast} />
        </div>

        {/* Primary actions */}
        <div className="order-3 flex shrink-0 items-center gap-1.5 lg:order-5">
          <button type="button" id="fill-ai-btn" onClick={onOpenAI} className="btn btn-outline px-2.5" title="Fill with AI">
            <Sparkles className="h-4 w-4 text-accent" />
            <span className="hidden xl:inline">Fill with AI</span>
          </button>
          <button type="button" id="export-btn" onClick={onOpenExport} className="btn btn-accent px-3">
            <Share className="h-4 w-4" />
            <span className="hidden xs:inline">Export</span>
          </button>
        </div>

        {/* View + focus controls (second row on mobile) */}
        <div className="order-4 flex w-full min-w-0 items-center gap-1.5 lg:ml-auto lg:w-auto">
          {isFull && (
            <div className="relative flex h-9 shrink-0 rounded-xl border border-line bg-cell p-[3px]" role="tablist" aria-label="View">
              {(
                [
                  { id: 'focus', label: 'Focus 3×3', icon: Grid2x2 },
                  { id: 'full', label: 'Full 9×9', icon: Grid3x3 },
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
                    className={`relative flex items-center gap-1.5 rounded-[9px] px-2.5 text-[12.5px] font-bold transition-colors ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="view-pill"
                        className="absolute inset-0 rounded-[9px] border border-line bg-raised shadow-sm"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                    <Icon className="relative h-3.5 w-3.5" />
                    <span className="relative whitespace-nowrap">{v.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          <span className="mx-0.5 hidden h-5 w-px bg-line lg:block" />

          <button
            type="button"
            id="highlight-toggle"
            onClick={() => onHighlightMode(!highlightMode)}
            aria-pressed={highlightMode}
            title="Highlight Focus: tap tiles to star your most important habits"
            className={`btn border px-2.5 ${highlightMode ? 'btn-on' : 'btn-outline'}`}
          >
            <Star className="h-4 w-4" fill={highlightMode ? 'currentColor' : 'none'} />
            <span className="hidden 2xl:inline">Highlight Focus</span>
            <span className="tabular-nums" aria-live="polite">
              {focusCount}
              <span className="hidden sm:inline"> Focus{' '}</span>
              <span className="hidden sm:inline lg:hidden xl:inline">{focusCount === 1 ? 'Habit' : 'Habits'}</span>
            </span>
          </button>

          <button
            type="button"
            id="dim-toggle"
            onClick={() => onDimOthers(!dimOthers)}
            aria-pressed={dimOthers}
            title="Dim Others: fade non-focus habits to 30%"
            className={`btn border px-2.5 ${dimOthers ? 'btn-on' : 'btn-outline'}`}
          >
            {dimOthers ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span className="hidden sm:inline">Dim Others</span>
          </button>

          <div className="ml-auto lg:ml-0">
            <ThemeMenu store={store} />
          </div>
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
              <Star className="h-3.5 w-3.5 fill-current" />
              Highlight mode — tap any habit to star it as a focus habit.
              <button type="button" onClick={() => onHighlightMode(false)} className="ml-auto underline-offset-2 hover:underline">
                Done
              </button>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
