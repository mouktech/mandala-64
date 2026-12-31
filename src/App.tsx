import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Grid3x3, Minus, Plus, Sparkles } from 'lucide-react'
import type { CellRef, ThemeId, ViewMode } from './types/grid'
import { getSuggestions } from './data/suggestions'
import {
  blockIdToVisualSlot,
  cellFromKey,
  filledCount,
  focusCount,
  getCenterHubCells,
  getPillarBlockCells,
  IDX_TO_POS,
  isGridBlank,
  orderedKeys,
  POS_TO_IDX,
  useMandalaStore,
} from './hooks/useMandalaStore'
import { useIsDesktop, useMediaQuery } from './hooks/useMediaQuery'
import { TopBar } from './components/TopBar'
import { MandalaFullGrid } from './components/MandalaFullGrid'
import { MandalaFocusView } from './components/MandalaFocusView'
import { MiniMap } from './components/MiniMap'
import { HabitSuggestionsBar } from './components/HabitSuggestionsBar'
import { TemplateModal } from './components/TemplateModal'
import { FillWithAIModal } from './components/FillWithAIModal'
import { ExportStudioModal } from './components/ExportStudioModal'
import { FeedbackModal } from './components/FeedbackModal'
import { AboutModal } from './components/AboutModal'
import { BackupModal } from './components/BackupModal'
import { QuickEditModal } from './components/QuickEditModal'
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
  const isMobile = useMediaQuery('(max-width: 639px)')

  const [view, setView] = useState<ViewMode>(() => (isDesktop ? 'full' : 'focus'))
  const [activeBlock, setActiveBlock] = useState<number>(4)
  const [direction, setDirection] = useState({ x: 0, y: 0 })
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [quickEditKey, setQuickEditKey] = useState<string | null>(null)
  const [highlightMode, setHighlightMode] = useState(false)
  const [dimOthers, setDimOthers] = useState(false)

  const [templateOpen, setTemplateOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)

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
      setQuickEditKey(null)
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
    setQuickEditKey(null)
    setActiveBlock(4)
  }

  // Guard activeBlock if activePillarCount shrinks below the currently focused pillar.
  const safeActiveBlock =
    activeBlock !== 4 && POS_TO_IDX[activeBlock] >= active.activePillarCount ? 4 : activeBlock

  const jumpToBlock = useCallback(
    (next: number) => {
      const fromSlot = blockIdToVisualSlot(active.activePillarCount, safeActiveBlock)
      const toSlot = blockIdToVisualSlot(active.activePillarCount, next)
      setDirection({
        x: Math.sign((toSlot % 3) - (fromSlot % 3)),
        y: Math.sign(Math.floor(toSlot / 3) - Math.floor(fromSlot / 3)),
      })
      setActiveBlock(next)
      setEditingKey(null)
      setQuickEditKey(null)
    },
    [active.activePillarCount, safeActiveBlock],
  )

  const zoomBlock = useCallback((block: number) => {
    setDirection({ x: 0, y: 0 })
    setActiveBlock(block)
    setView('focus')
    setEditingKey(null)
    setQuickEditKey(null)
  }, [])

  const handleAddPillar = useCallback(() => {
    if (active.activePillarCount >= 8) return
    const nextCount = active.activePillarCount + 1
    store.addPillar()
    showToast(`Added Pillar ${nextCount} (${nextCount}×${active.habitsPerPillar})`)
  }, [active.activePillarCount, active.habitsPerPillar, store, showToast])

  const handleRemovePillar = useCallback(() => {
    if (active.activePillarCount <= 1) return
    const nextCount = active.activePillarCount - 1
    store.removePillar()
    if (activeBlock !== 4 && POS_TO_IDX[activeBlock] >= nextCount) {
      setActiveBlock(4)
    }
    showToast(`Now showing ${nextCount} pillar${nextCount === 1 ? '' : 's'} (text preserved)`)
  }, [active.activePillarCount, activeBlock, store, showToast])

  /* ── tile interaction controller ── */
  const onActivate = useCallback(
    (cell: CellRef) => {
      if (highlightMode) {
        if (cell.focusable) store.toggleCellFocus(cell)
        return
      }
      if (isMobile) {
        setQuickEditKey(cell.key)
        return
      }
      setEditingKey(cell.key)
    },
    [highlightMode, isMobile, store],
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
      const keys = orderedKeys(active, view, safeActiveBlock)
      const idx = keys.indexOf(cell.key)
      if (idx === -1) return
      const next = keys[(idx + dir + keys.length) % keys.length]
      setEditingKey(next)
    },
    [active, view, safeActiveBlock],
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
  const quickEditCell = useMemo(() => cellFromKey(active, quickEditKey), [active, quickEditKey])

  const suggestionContext = useMemo(() => {
    if (!editingCell || editingCell.kind !== 'habit') return { label: '', items: [] as string[] }
    const pillar = active.pillars[editingCell.pillarIndex]
    if (!pillar || !pillar.title.trim()) return { label: '', items: [] as string[] }
    const used = pillar.habits.slice(0, active.habitsPerPillar).map((h) => h.text)
    return { label: pillar.title.trim(), items: getSuggestions(pillar.title, used, 5) }
  }, [active, editingCell])

  const quickEditSuggestions = useMemo(() => {
    if (!quickEditCell || quickEditCell.kind !== 'habit') return [] as string[]
    const pillar = active.pillars[quickEditCell.pillarIndex]
    if (!pillar || !pillar.title.trim()) return [] as string[]
    const used = pillar.habits.slice(0, active.habitsPerPillar).map((h) => h.text)
    return getSuggestions(pillar.title, used, 5)
  }, [active, quickEditCell])

  const pickSuggestion = useCallback(
    (text: string) => {
      if (!editingCell) return
      store.setCellText(editingCell, text)
      setEditingKey(null)
    },
    [editingCell, store],
  )

  const handleQuickEditSave = useCallback(
    (cell: CellRef, text: string, nextFocus: boolean) => {
      store.setCellText(cell, text)
      if (cell.focusable && nextFocus !== cell.isFocus) {
        store.toggleCellFocus(cell)
      }
    },
    [store],
  )

  const totalFocus = useMemo(() => focusCount(active), [active])
  const progress = useMemo(() => filledCount(active), [active])
  const blankCanvas = useMemo(() => isGridBlank(active), [active])

  const focusBlockContent = useMemo(() => {
    if (safeActiveBlock === 4) {
      const { center, pillars } = getCenterHubCells(active)
      return {
        anchor: center,
        items: pillars,
        eyebrow: `Center Goal · ${active.activePillarCount} pillar${active.activePillarCount === 1 ? '' : 's'}`,
        title: active.centerGoal.trim() || 'Core Goal & Pillars',
        hint: 'Click your central goal and surrounding pillars. Outer pillar blocks stay in sync automatically.',
        canAddSlot: active.activePillarCount < 8,
        addSlotLabel: `Add Pillar ${active.activePillarCount + 1}`,
      }
    }
    const pIdx = POS_TO_IDX[safeActiveBlock]
    const { header, habits } = getPillarBlockCells(active, pIdx)
    const done = habits.filter((h) => h.text.trim()).length
    return {
      anchor: header,
      items: habits,
      eyebrow: `Pillar ${pIdx + 1} of ${active.activePillarCount} · ${done}/${active.habitsPerPillar} habits`,
      title: header.text.trim() || `Pillar ${pIdx + 1}`,
      hint: 'Click any tile to add a habit, or edit the pillar tile to rename it everywhere.',
      canAddSlot: false,
      addSlotLabel: '',
    }
  }, [active, safeActiveBlock])

  const pillarControls = (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        id="add-pillar-btn"
        disabled={active.activePillarCount >= 8}
        onClick={handleAddPillar}
        className="btn btn-outline h-8 px-2.5 text-[12px]"
      >
        <Plus className="h-3.5 w-3.5 text-accent" />
        Add Pillar
      </button>
      <button
        type="button"
        id="remove-pillar-btn"
        disabled={active.activePillarCount <= 1}
        onClick={handleRemovePillar}
        className="btn btn-outline h-8 px-2.5 text-[12px]"
      >
        <Minus className="h-3.5 w-3.5" />
        Remove Pillar
      </button>
      {blankCanvas && (
        <button
          type="button"
          id="load-example-btn"
          onClick={() => setTemplateOpen(true)}
          className="btn btn-ghost h-8 px-2.5 text-[12px] text-accent"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Example
        </button>
      )}
    </div>
  )

  return (
    <div className="flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-hidden">
      <h1 className="sr-only">{active.title} — Mandala 64 Habit & Goal Planner</h1>

      <TopBar
        store={store}
        view={view}
        onViewChange={(v) => {
          setView(v)
          setEditingKey(null)
          setQuickEditKey(null)
        }}
        highlightMode={highlightMode}
        onHighlightMode={(v) => {
          setHighlightMode(v)
          if (v) {
            setEditingKey(null)
            setQuickEditKey(null)
          }
        }}
        dimOthers={dimOthers}
        onDimOthers={setDimOthers}
        focusCount={totalFocus}
        onNewGrid={() => setTemplateOpen(true)}
        onOpenAI={() => setAiOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onToast={showToast}
      />

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col items-center justify-center px-3 py-3 sm:px-6 sm:py-4">
        <AnimatePresence mode="wait">
          {/* ─── FULL / OVERVIEW VIEW (Desktop primary + Mobile Overview) ─── */}
          {view === 'full' && (
            <motion.section
              key={`full-${active.id}`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.2 }}
              className="flex w-full min-w-0 flex-col items-center justify-center gap-3"
            >
              {!isDesktop && (
                <div
                  className="flex w-full items-center justify-between gap-2 px-0.5"
                  style={{ maxWidth: 'min(calc(100vw - 24px), calc(100dvh - 240px), 620px)' }}
                >
                  <p className="label-xs">
                    {isMobile ? 'Overview · Tap any cell to edit' : 'Overview · Tap any block to zoom in'}
                  </p>
                  <span className="text-[11.5px] font-semibold tabular-nums text-muted">
                    {progress.filled}/{progress.total}
                  </span>
                </div>
              )}

              <MandalaFullGrid
                grid={active}
                controller={controller}
                interaction={isDesktop || isMobile ? 'edit' : 'navigate'}
                activeBlock={safeActiveBlock}
                onZoomBlock={zoomBlock}
                onAddPillar={handleAddPillar}
              />

              <div
                className="flex w-full flex-wrap items-center justify-between gap-2 text-[12px] text-muted"
                style={{
                  maxWidth: isDesktop
                    ? 'min(calc(100dvh - 156px), calc(100vw - 48px), 740px)'
                    : 'min(calc(100vw - 24px), calc(100dvh - 240px), 620px)',
                }}
              >
                {pillarControls}
                <div className="flex items-center gap-3">
                  {isDesktop && (
                    <span className="hidden md:inline">
                      Click any cell to edit · <kbd className="rounded border border-line bg-cell px-1.5 py-0.5 font-mono text-[10.5px]">Tab</kbd> next
                    </span>
                  )}
                  <span className="font-semibold tabular-nums">
                    {progress.filled}/{progress.total} habits filled
                  </span>
                </div>
              </div>
            </motion.section>
          )}

          {/* ─── FOCUS VIEW (Mobile default + Desktop distraction-free block zoom) ─── */}
          {view === 'focus' && (
            <motion.section
              key={`focus-${active.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="flex w-full max-w-[920px] flex-1 flex-col items-center justify-between gap-4 lg:flex-row lg:items-center lg:justify-center lg:gap-10"
            >
              <div className="flex w-full min-w-0 max-w-[520px] flex-col items-center gap-3">
                {/* Block header */}
                <div className="flex w-full min-w-0 items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="label-xs">{focusBlockContent.eyebrow}</p>
                    <h2 className="mt-0.5 truncate font-display text-[24px] leading-tight tracking-[-0.01em] text-ink sm:text-[30px]">
                      {focusBlockContent.title}
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {safeActiveBlock !== 4 && (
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
                        Overview
                      </button>
                    )}
                  </div>
                </div>

                {/* Zoomed block editor */}
                <MandalaFocusView
                  anchor={focusBlockContent.anchor}
                  items={focusBlockContent.items}
                  isCenterHub={safeActiveBlock === 4}
                  animKey={`${active.id}-${safeActiveBlock}-${active.activePillarCount}-${active.habitsPerPillar}`}
                  direction={direction}
                  controller={controller}
                  onAddSlot={focusBlockContent.canAddSlot ? handleAddPillar : undefined}
                  addSlotLabel={focusBlockContent.addSlotLabel}
                  className="w-full"
                />

                {/* Inline suggestion bar on tablet (mobile uses QuickEditModal suggestions) */}
                {!isDesktop && !isMobile && suggestionContext.items.length > 0 && (
                  <HabitSuggestionsBar
                    context={suggestionContext.label}
                    suggestions={suggestionContext.items}
                    onPick={pickSuggestion}
                  />
                )}
              </div>

              {/* Mini-Map navigator & quick pillar controls */}
              <aside
                aria-label="Block navigation"
                className="panel flex w-full min-w-0 max-w-[520px] flex-col gap-3 px-3 py-3 sm:px-4 lg:w-auto lg:items-center lg:p-5"
              >
                <div className="flex items-center justify-between gap-3 sm:gap-4 lg:flex-col lg:items-center">
                  <div className="min-w-0 flex-1 lg:w-48 lg:flex-initial lg:text-center">
                    <p className="label-xs">Navigate Blocks</p>
                    <p className="mt-1 text-[12px] leading-snug text-muted">{focusBlockContent.hint}</p>
                    <p className="mt-2 text-[11.5px] font-semibold tabular-nums text-ink">
                      {progress.filled}/{progress.total} habits · {active.activePillarCount}×{active.habitsPerPillar}
                    </p>
                  </div>
                  <MiniMap
                    grid={active}
                    activeBlock={safeActiveBlock}
                    onSelect={jumpToBlock}
                    onAddPillar={active.activePillarCount < 8 ? handleAddPillar : undefined}
                    size={isDesktop ? 'lg' : 'md'}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-line pt-2.5 lg:w-full lg:justify-center">
                  {pillarControls}
                </div>
              </aside>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Floating suggestions bar for Desktop */}
      {isDesktop && suggestionContext.items.length > 0 && (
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
        onCreate={(tplId, pillars, habits, title) => {
          store.createGrid(tplId, pillars, habits, title)
          setView(isDesktop ? 'full' : 'focus')
          setActiveBlock(4)
          showToast(`Created ${pillars}×${habits} grid (${pillars * habits} habits)`)
        }}
      />

      <FillWithAIModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        grid={active}
        onApply={(payload) => {
          store.applyAIFill(payload)
          if (safeActiveBlock !== 4 && POS_TO_IDX[safeActiveBlock] >= payload.detectedPillars) {
            setActiveBlock(IDX_TO_POS[0])
          }
          showToast(`Populated ${payload.detectedPillars}×${payload.detectedHabits} grid from AI JSON`)
        }}
      />

      <ExportStudioModal open={exportOpen} onClose={() => setExportOpen(false)} grid={active} />

      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
      />

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} onToast={showToast} />

      <BackupModal open={backupOpen} onClose={() => setBackupOpen(false)} store={store} onToast={showToast} />

      <QuickEditModal
        cell={quickEditCell}
        pillarTitle={quickEditCell && quickEditCell.pillarIndex >= 0 ? active.pillars[quickEditCell.pillarIndex]?.title : undefined}
        suggestions={quickEditSuggestions}
        onSave={handleQuickEditSave}
        onClose={() => setQuickEditKey(null)}
        onZoomBlock={view === 'full' ? zoomBlock : undefined}
      />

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
