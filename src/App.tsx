import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Expand, Grid3x3, Sparkles } from 'lucide-react'
import type { CellRef, ThemeId, ViewMode } from './types/grid'
import { getSuggestions } from './data/suggestions'
import {
  cellFromKey,
  filledCount,
  focusCount,
  getBlockCells,
  getMiniCells,
  orderedKeys,
  POS_TO_IDX,
  useMandalaStore,
} from './hooks/useMandalaStore'
import { useIsDesktop } from './hooks/useMediaQuery'
import { TopBar } from './components/TopBar'
import { MandalaFullGrid } from './components/MandalaFullGrid'
import { MandalaFocusView } from './components/MandalaFocusView'
import { MiniMap } from './components/MiniMap'
import { HabitSuggestionsBar } from './components/HabitSuggestionsBar'
import { TemplateModal } from './components/TemplateModal'
import { FillWithAIModal } from './components/FillWithAIModal'
import { ExportStudioModal } from './components/ExportStudioModal'
import type { TileController } from './components/HabitTile'

const THEME_META: Record<ThemeId, string> = {
  obsidian: '#09090B',
  paper: '#FAF7F2',
  mono: '#FFFFFF',
}

export default function App() {
  const store = useMandalaStore()
  const { active } = store
  const isDesktop = useIsDesktop()

  const [view, setView] = useState<ViewMode>(() => (isDesktop ? 'full' : 'focus'))
  const [activeBlock, setActiveBlock] = useState<number>(4)
  const [direction, setDirection] = useState({ x: 0, y: 0 })
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [highlightMode, setHighlightMode] = useState(false)
  const [dimOthers, setDimOthers] = useState(false)

  const [templateOpen, setTemplateOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  // Sync adaptive default view whenever crossing the 1024px breakpoint.
  const prevDesktop = useRef(isDesktop)
  useEffect(() => {
    if (prevDesktop.current !== isDesktop) {
      prevDesktop.current = isDesktop
      setView(isDesktop ? 'full' : 'focus')
      setEditingKey(null)
    }
  }, [isDesktop])

  // Apply active theme to <html> and mobile theme-color meta.
  useEffect(() => {
    document.documentElement.dataset.theme = active.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', THEME_META[active.theme])
  }, [active.theme])

  // Reset transient editing state when switching grids.
  const [prevGridId, setPrevGridId] = useState(active.id)
  if (prevGridId !== active.id) {
    setPrevGridId(active.id)
    setEditingKey(null)
    setActiveBlock(4)
  }

  const jumpToBlock = useCallback(
    (next: number) => {
      setDirection({
        x: Math.sign((next % 3) - (activeBlock % 3)),
        y: Math.sign(Math.floor(next / 3) - Math.floor(activeBlock / 3)),
      })
      setActiveBlock(next)
      setEditingKey(null)
    },
    [activeBlock],
  )

  const zoomBlock = useCallback(
    (block: number) => {
      setDirection({ x: 0, y: 0 })
      setActiveBlock(block)
      setView('focus')
      setEditingKey(null)
    },
    [],
  )

  /* ── tile interaction controller ── */
  const onActivate = useCallback(
    (cell: CellRef) => {
      if (highlightMode) {
        if (cell.focusable) store.toggleCellFocus(cell)
        return
      }
      setEditingKey(cell.key)
    },
    [highlightMode, store],
  )

  const onChange = useCallback(
    (cell: CellRef, text: string) => {
      store.setCellText(cell, text)
    },
    [store],
  )

  const onDone = useCallback((cell: CellRef) => {
    setEditingKey((cur) => (cur === cell.key ? null : cur))
  }, [])

  const onNavigate = useCallback(
    (cell: CellRef, dir: 1 | -1) => {
      const keys = orderedKeys(active, view, activeBlock)
      const idx = keys.indexOf(cell.key)
      if (idx === -1) return
      const next = keys[(idx + dir + keys.length) % keys.length]
      setEditingKey(next)
    },
    [active, view, activeBlock],
  )

  const controller: TileController = useMemo(
    () => ({
      editingKey,
      highlightMode,
      dimOthers,
      onActivate,
      onChange,
      onDone,
      onNavigate,
      onToggleFocus: store.toggleCellFocus,
    }),
    [editingKey, highlightMode, dimOthers, onActivate, onChange, onDone, onNavigate, store.toggleCellFocus],
  )

  /* ── contextual habit suggestions for the currently edited habit tile ── */
  const editingCell = useMemo(() => cellFromKey(active, editingKey), [active, editingKey])
  const suggestionContext = useMemo(() => {
    if (!editingCell || editingCell.kind !== 'habit') return { label: '', items: [] as string[] }
    if (active.mode === 'mini') {
      const contextText = active.centerGoal || active.title
      const used = active.pillars.map((p) => p.title)
      return { label: contextText.trim() || 'your goal', items: getSuggestions(contextText, used, 5) }
    }
    const pillar = active.pillars[editingCell.pillarIndex]
    const used = pillar.habits.map((h) => h.text)
    return { label: pillar.title.trim(), items: getSuggestions(pillar.title, used, 5) }
  }, [active, editingCell])

  const pickSuggestion = useCallback(
    (text: string) => {
      if (!editingCell) return
      store.setCellText(editingCell, text)
      setEditingKey(null)
    },
    [editingCell, store],
  )

  const totalFocus = useMemo(() => focusCount(active), [active])
  const progress = useMemo(() => filledCount(active), [active])

  const isMini = active.mode === 'mini'
  const showFullGrid = !isMini && view === 'full'
  const showFocusView = !isMini && view === 'focus'

  const activeBlockMeta = useMemo(() => {
    if (activeBlock === 4) {
      return {
        eyebrow: 'Center Block · 5 of 9',
        title: active.centerGoal.trim() || 'Core Goal & 8 Pillars',
        hint: 'Edit your central goal and 8 surrounding pillars. Outer blocks stay in sync automatically.',
      }
    }
    const pIdx = POS_TO_IDX[activeBlock]
    const pillar = active.pillars[pIdx]
    const done = pillar.habits.filter((h) => h.text.trim()).length
    return {
      eyebrow: `Pillar ${pIdx + 1} of 8 · ${done}/8 habits`,
      title: pillar.title.trim() || `Pillar ${pIdx + 1}`,
      hint: 'Tap any outer square to add a habit, or edit the center square to rename this pillar everywhere.',
    }
  }, [active, activeBlock])

  const handlePromote = () => {
    store.promoteToFull()
    setActiveBlock(4)
    setView(isDesktop ? 'full' : 'focus')
    showToast('Expanded to 64-habit 9×9 grid')
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <h1 className="sr-only">{active.title} — Mandala Chart 64-Habit Goal Planner</h1>

      <TopBar
        store={store}
        view={view}
        onViewChange={(v) => {
          setView(v)
          setEditingKey(null)
        }}
        highlightMode={highlightMode}
        onHighlightMode={(v) => {
          setHighlightMode(v)
          if (v) setEditingKey(null)
        }}
        dimOthers={dimOthers}
        onDimOthers={setDimOthers}
        focusCount={totalFocus}
        onNewGrid={() => setTemplateOpen(true)}
        onOpenAI={() => setAiOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onToast={showToast}
      />

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-5">
        <AnimatePresence mode="wait">
          {/* ─── MINI MODE (3×3) ─── */}
          {isMini && (
            <motion.section
              key={`mini-${active.id}`}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              className="flex w-full max-w-[540px] flex-col items-center gap-5"
            >
              <div className="w-full text-center">
                <p className="label-xs">Mini Mandala · {progress.filled}/{progress.total} filled</p>
                <p className="mt-1 text-[13px] text-muted">
                  Start focused with 1 goal and 8 habits. Promote to 64 habits whenever you’re ready.
                </p>
              </div>

              <MandalaFocusView
                cells={getMiniCells(active)}
                animKey={`mini-${active.id}`}
                direction={{ x: 0, y: 0 }}
                controller={controller}
                className="w-full max-w-[min(520px,calc(100vw-24px))]"
              />

              {suggestionContext.items.length > 0 && (
                <HabitSuggestionsBar
                  context={suggestionContext.label}
                  suggestions={suggestionContext.items}
                  onPick={pickSuggestion}
                />
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  id="expand-to-full-btn"
                  onClick={handlePromote}
                  className="btn btn-accent h-11 px-5 text-[14px]"
                >
                  <Expand className="h-4 w-4" />
                  Expand to 64 Habits (9×9)
                </button>
                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  className="btn btn-outline h-11 px-4 text-[13.5px]"
                >
                  <Sparkles className="h-4 w-4 text-accent" />
                  Fill with AI
                </button>
              </div>
            </motion.section>
          )}

          {/* ─── FULL 9×9 VIEW (Desktop primary + Mobile Bird's-Eye) ─── */}
          {showFullGrid && (
            <motion.section
              key={`full-${active.id}`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.2 }}
              className="flex w-full flex-col items-center justify-center gap-3"
            >
              {!isDesktop && (
                <div className="flex w-full max-w-[min(94vw,640px)] items-center justify-between gap-2 px-0.5">
                  <p className="label-xs">Bird’s-Eye · Tap any 3×3 block to zoom in</p>
                  <span className="text-[11.5px] font-semibold tabular-nums text-muted">
                    {progress.filled}/{progress.total}
                  </span>
                </div>
              )}

              <MandalaFullGrid
                grid={active}
                controller={controller}
                interaction={isDesktop ? 'edit' : 'navigate'}
                activeBlock={activeBlock}
                onZoomBlock={zoomBlock}
                style={
                  isDesktop
                    ? { width: 'min(80vh, 80vw)', height: 'min(80vh, 80vw)' }
                    : { width: 'min(calc(100vw - 24px), 640px)', height: 'min(calc(100vw - 24px), 640px)' }
                }
              />

              {isDesktop && (
                <div className="flex w-full items-center justify-between text-[12px] text-muted" style={{ maxWidth: 'min(80vh, 80vw)' }}>
                  <span>
                    Click any tile to edit · <kbd className="rounded border border-line bg-cell px-1.5 py-0.5 font-mono text-[10.5px]">Tab</kbd> next · hover a block to zoom
                  </span>
                  <span className="tabular-nums font-semibold">
                    {progress.filled}/{progress.total} habits filled
                  </span>
                </div>
              )}
            </motion.section>
          )}

          {/* ─── FOCUS 3×3 VIEW (Mobile default + Desktop distraction-free block zoom) ─── */}
          {showFocusView && (
            <motion.section
              key={`focus-${active.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="flex w-full max-w-[920px] flex-1 flex-col items-center justify-between gap-4 lg:flex-row lg:items-center lg:justify-center lg:gap-10"
            >
              <div className="flex w-full max-w-[520px] flex-col items-center gap-3.5">
                {/* Block header */}
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="label-xs">{activeBlockMeta.eyebrow}</p>
                    <h2 className="mt-0.5 truncate font-display text-[26px] leading-tight tracking-[-0.01em] text-ink sm:text-[30px]">
                      {activeBlockMeta.title}
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {activeBlock !== 4 && (
                      <button
                        type="button"
                        id="back-to-center-btn"
                        onClick={() => jumpToBlock(4)}
                        className="btn btn-outline h-8 px-2.5 text-[12px]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Center
                      </button>
                    )}
                    {isDesktop && (
                      <button
                        type="button"
                        id="back-to-full-btn"
                        onClick={() => setView('full')}
                        className="btn btn-outline h-8 px-2.5 text-[12px]"
                      >
                        <Grid3x3 className="h-3.5 w-3.5" />
                        Full 9×9
                      </button>
                    )}
                  </div>
                </div>

                {/* Zoomed 3×3 editor */}
                <MandalaFocusView
                  cells={getBlockCells(active, activeBlock)}
                  animKey={`${active.id}-${activeBlock}`}
                  direction={direction}
                  controller={controller}
                  className="w-full"
                />

                {/* Inline suggestion bar on mobile/tablet (desktop uses floating bar below too) */}
                {!isDesktop && suggestionContext.items.length > 0 && (
                  <HabitSuggestionsBar
                    context={suggestionContext.label}
                    suggestions={suggestionContext.items}
                    onPick={pickSuggestion}
                  />
                )}
              </div>

              {/* Mini-Map navigator: docked bottom card on mobile, clean sidebar panel on desktop */}
              <aside
                aria-label="Block navigation"
                className="panel flex w-full max-w-[520px] items-center justify-between gap-4 px-4 py-3 lg:w-auto lg:flex-col lg:items-center lg:p-5"
              >
                <div className="min-w-0 flex-1 lg:w-44 lg:flex-initial lg:text-center">
                  <p className="label-xs">Navigate Blocks</p>
                  <p className="mt-1 text-[12px] leading-snug text-muted">
                    {activeBlockMeta.hint}
                  </p>
                  <p className="mt-2 text-[11.5px] font-semibold tabular-nums text-ink">
                    {progress.filled}/{progress.total} habits complete
                  </p>
                </div>
                <MiniMap
                  grid={active}
                  activeBlock={activeBlock}
                  onSelect={jumpToBlock}
                  size={isDesktop ? 'lg' : 'md'}
                />
              </aside>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Floating suggestions bar for Desktop (and Full 9×9 view) */}
      {isDesktop && !isMini && suggestionContext.items.length > 0 && (
        <HabitSuggestionsBar
          floating
          context={suggestionContext.label}
          suggestions={suggestionContext.items}
          onPick={pickSuggestion}
        />
      )}

      {/* Modals */}
      <TemplateModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onCreate={(tplId, mode, title) => {
          store.createGrid(tplId, mode, title)
          setView(isDesktop ? 'full' : 'focus')
          setActiveBlock(4)
          showToast(`Created ${mode === 'mini' ? 'Mini 3×3' : 'Full 9×9'} grid`)
        }}
      />

      <FillWithAIModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        grid={active}
        onApply={(payload, opts) => {
          store.applyAIFill(payload, opts)
          if (opts.promote) {
            setView(isDesktop ? 'full' : 'focus')
            setActiveBlock(4)
          }
          showToast('Grid populated from AI JSON')
        }}
      />

      <ExportStudioModal open={exportOpen} onClose={() => setExportOpen(false)} grid={active} />

      {/* Subtle toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
          >
            <div className="panel flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold text-ink">
              <span className="h-2 w-2 rounded-full bg-accent" />
              {toast}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
