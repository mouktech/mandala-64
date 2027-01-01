import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Grid3x3, Minus, Plus, Sparkles } from 'lucide-react'
import type { CellRef, ThemeId, ViewMode } from './types/grid'
import { getSuggestions } from './data/suggestions'
import { getTemplateNativeSize, TEMPLATES } from './data/templates'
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
  pillarFilledCount,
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
import { AboutModal } from './components/AboutModal'
import { BackupModal } from './components/BackupModal'
import { QuickEditModal } from './components/QuickEditModal'
import type { TileController } from './components/HabitTile'

const THEME_META: Record<ThemeId, string> = {
  obsidian: '#09090B',
  paper: '#FAF7F2',
  mono: '#FFFFFF',
}

type ModalId = 'template' | 'ai' | 'export' | 'about' | 'backup' | 'quick-edit' | null

interface NavState {
  __mandala: true
  depth: number
  view: ViewMode
  activeBlock: number
  modal: ModalId
  quickEditKey: string | null
}

function isNavState(raw: unknown): raw is NavState {
  return Boolean(raw && typeof raw === 'object' && (raw as Record<string, unknown>).__mandala === true)
}

export default function App() {
  const store = useMandalaStore()
  const { active } = store
  const isDesktop = useIsDesktop()
  const isMobile = useMediaQuery('(max-width: 639px)')

  const [nav, setNav] = useState<NavState>(() => ({
    __mandala: true,
    depth: 0,
    view: isDesktop ? 'full' : 'focus',
    activeBlock: 4,
    modal: null,
    quickEditKey: null,
  }))
  const navRef = useRef<NavState>(nav)
  const historyStackRef = useRef<Record<number, NavState>>({ 0: nav })
  const backPendingRef = useRef(false)
  const postPopOverrideRef = useRef<Partial<Pick<NavState, 'view' | 'activeBlock'>> | null>(null)

  const [direction, setDirection] = useState({ x: 0, y: 0 })
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [highlightMode, setHighlightMode] = useState(false)
  const [dimOthers, setDimOthers] = useState(false)

  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2800)
  }, [])

  // Keep navRef synchronized on commit.
  useEffect(() => {
    navRef.current = nav
    historyStackRef.current[nav.depth] = nav
  }, [nav])

  // Initialize root history entry and wire Browser Back / Forward navigation.
  useEffect(() => {
    const initial = navRef.current
    try {
      window.history.replaceState(initial, '')
    } catch {
      /* ignore restricted history environments */
    }

    const onPopState = (e: PopStateEvent) => {
      backPendingRef.current = false
      const incoming = isNavState(e.state) ? e.state : historyStackRef.current[0]
      if (!incoming) return

      let resolved = incoming
      const override = postPopOverrideRef.current
      if (override) {
        postPopOverrideRef.current = null
        resolved = { ...incoming, ...override, modal: null, quickEditKey: null }
        try {
          window.history.replaceState(resolved, '')
        } catch {
          /* ignore */
        }
      }

      navRef.current = resolved
      historyStackRef.current[resolved.depth] = resolved
      setNav(resolved)
      setEditingKey(null)
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const pushNav = useCallback((patch: Partial<Omit<NavState, '__mandala' | 'depth'>>) => {
    const cur = navRef.current
    const next: NavState = {
      __mandala: true,
      depth: cur.depth + 1,
      view: patch.view ?? cur.view,
      activeBlock: patch.activeBlock ?? cur.activeBlock,
      modal: patch.modal !== undefined ? patch.modal : cur.modal,
      quickEditKey: patch.quickEditKey !== undefined ? patch.quickEditKey : cur.quickEditKey,
    }
    backPendingRef.current = false
    navRef.current = next
    historyStackRef.current[next.depth] = next
    try {
      window.history.pushState(next, '')
    } catch {
      /* ignore */
    }
    setNav(next)
  }, [])

  const replaceNav = useCallback((patch: Partial<Omit<NavState, '__mandala' | 'depth'>>) => {
    const cur = navRef.current
    const next: NavState = {
      ...cur,
      view: patch.view ?? cur.view,
      activeBlock: patch.activeBlock ?? cur.activeBlock,
      modal: patch.modal !== undefined ? patch.modal : cur.modal,
      quickEditKey: patch.quickEditKey !== undefined ? patch.quickEditKey : cur.quickEditKey,
    }
    navRef.current = next
    historyStackRef.current[next.depth] = next
    try {
      window.history.replaceState(next, '')
    } catch {
      /* ignore */
    }
    setNav(next)
  }, [])

  const openModal = useCallback(
    (modal: Exclude<ModalId, null>, quickEditKey: string | null = null) => {
      setEditingKey(null)
      pushNav({ modal, quickEditKey })
    },
    [pushNav],
  )

  const closeModal = useCallback(() => {
    const cur = navRef.current
    if (cur.modal === null) return
    if (backPendingRef.current) return
    if (cur.depth > 0) {
      backPendingRef.current = true
      window.history.back()
      return
    }
    replaceNav({ modal: null, quickEditKey: null })
  }, [replaceNav])

  // Sync adaptive default view whenever crossing the 1024px breakpoint.
  const [prevDesktop, setPrevDesktop] = useState(isDesktop)
  if (prevDesktop !== isDesktop) {
    setPrevDesktop(isDesktop)
    const nextView: ViewMode = isDesktop ? 'full' : 'focus'
    setNav((cur) => {
      const updated: NavState = { ...cur, view: nextView, modal: cur.modal === 'quick-edit' ? null : cur.modal, quickEditKey: null }
      try {
        window.history.replaceState(updated, '')
      } catch {
        /* ignore */
      }
      return updated
    })
    setEditingKey(null)
  }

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
    if (nav.activeBlock !== 4 || nav.quickEditKey !== null) {
      setNav((cur) => ({ ...cur, activeBlock: 4, quickEditKey: null }))
    }
  }

  const { view, activeBlock, modal, quickEditKey } = nav

  // Guard activeBlock if activePillarCount shrinks below the currently focused pillar.
  const safeActiveBlock =
    activeBlock !== 4 && POS_TO_IDX[activeBlock] >= active.activePillarCount ? 4 : activeBlock

  const jumpToBlock = useCallback(
    (next: number) => {
      if (next === safeActiveBlock) return
      const fromSlot = blockIdToVisualSlot(active.activePillarCount, safeActiveBlock)
      const toSlot = blockIdToVisualSlot(active.activePillarCount, next)
      setDirection({
        x: Math.sign((toSlot % 3) - (fromSlot % 3)),
        y: Math.sign(Math.floor(toSlot / 3) - Math.floor(fromSlot / 3)),
      })
      setEditingKey(null)

      const cur = navRef.current
      const prev = cur.depth > 0 ? historyStackRef.current[cur.depth - 1] : undefined
      if (next === 4 && prev && prev.view === 'focus' && prev.activeBlock === 4 && prev.modal === null && !backPendingRef.current) {
        backPendingRef.current = true
        window.history.back()
        return
      }
      pushNav({ view: 'focus', activeBlock: next, modal: null, quickEditKey: null })
    },
    [active.activePillarCount, safeActiveBlock, pushNav],
  )

  const zoomBlock = useCallback(
    (block: number) => {
      setDirection({ x: 0, y: 0 })
      setEditingKey(null)
      pushNav({ view: 'focus', activeBlock: block, modal: null, quickEditKey: null })
    },
    [pushNav],
  )

  const zoomFromQuickEdit = useCallback(
    (block: number) => {
      setDirection({ x: 0, y: 0 })
      setEditingKey(null)
      // Replace the QuickEdit history entry with Pillar Focus so Back returns directly to Overview.
      replaceNav({ view: 'focus', activeBlock: block, modal: null, quickEditKey: null })
    },
    [replaceNav],
  )

  const handleViewChange = useCallback(
    (nextView: ViewMode) => {
      setEditingKey(null)
      const cur = navRef.current
      if (nextView === cur.view) return
      const prev = cur.depth > 0 ? historyStackRef.current[cur.depth - 1] : undefined
      if (prev && prev.view === nextView && prev.modal === null && !backPendingRef.current) {
        backPendingRef.current = true
        window.history.back()
        return
      }
      pushNav({ view: nextView, modal: null, quickEditKey: null })
    },
    [pushNav],
  )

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
    if (navRef.current.activeBlock !== 4 && POS_TO_IDX[navRef.current.activeBlock] >= nextCount) {
      replaceNav({ activeBlock: 4 })
    }
    showToast(`Now showing ${nextCount} pillar${nextCount === 1 ? '' : 's'} (text preserved)`)
  }, [active.activePillarCount, store, showToast, replaceNav])

  /* ── tile interaction controller ── */
  const onActivate = useCallback(
    (cell: CellRef) => {
      if (highlightMode) {
        if (cell.focusable && cell.text.trim().length > 0) {
          store.toggleCellFocus(cell)
        } else if (cell.focusable) {
          showToast('Type a habit first to star it')
        }
        return
      }
      if (isMobile) {
        openModal('quick-edit', cell.key)
        return
      }
      setEditingKey(cell.key)
    },
    [highlightMode, isMobile, store, openModal, showToast],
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
  const quickEditCell = useMemo(
    () => (modal === 'quick-edit' ? cellFromKey(active, quickEditKey) : null),
    [active, modal, quickEditKey],
  )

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
      if (cell.focusable) {
        const desiredFocus = text.trim().length > 0 ? nextFocus : false
        const currentAfterClear = text.trim().length > 0 ? cell.isFocus : false
        if (desiredFocus !== currentAfterClear) {
          store.toggleCellFocus(cell)
        }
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
        eyebrow: `Core Goal · ${progress.filled}/${progress.total} habits`,
        title: active.centerGoal.trim() || 'Core Goal & Pillars',
        hint: 'Click your central goal and surrounding pillars. Outer pillar blocks stay in sync automatically.',
      }
    }
    const pIdx = POS_TO_IDX[safeActiveBlock]
    const { header, habits } = getPillarBlockCells(active, pIdx)
    const { filled, total } = pillarFilledCount(active, pIdx)
    const pillarName = header.text.trim() || `Pillar ${pIdx + 1}`
    return {
      anchor: header,
      items: habits,
      eyebrow: `${pillarName} · ${filled}/${total} habits`,
      title: pillarName,
      hint: 'Click any tile to add a habit, or edit the pillar tile to rename it everywhere.',
    }
  }, [active, safeActiveBlock, progress.filled, progress.total])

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
          onClick={() => openModal('template')}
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
        onViewChange={handleViewChange}
        highlightMode={highlightMode}
        onHighlightMode={(v) => {
          setHighlightMode(v)
          if (v) setEditingKey(null)
        }}
        dimOthers={dimOthers}
        onDimOthers={setDimOthers}
        focusCount={totalFocus}
        onNewGrid={() => openModal('template')}
        onOpenAI={() => openModal('ai')}
        onOpenExport={() => openModal('export')}
        onOpenAbout={() => openModal('about')}
        onOpenBackup={() => openModal('backup')}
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
                    {progress.filled}/{progress.total} habits
                  </span>
                </div>
              )}

              <MandalaFullGrid
                grid={active}
                controller={controller}
                interaction={isDesktop || isMobile ? 'edit' : 'navigate'}
                activeBlock={safeActiveBlock}
                onZoomBlock={zoomBlock}
              />

              <div
                className="flex w-full flex-wrap items-center justify-between gap-2 text-[12px] text-muted"
                style={{
                  maxWidth: isDesktop
                    ? 'min(calc(100dvh - 180px), calc(100vw - 32px), 720px)'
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
                  <span id="overview-filled-count" className="font-semibold tabular-nums">
                    {progress.filled}/{progress.total} habits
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
                    <p id="focus-eyebrow" className="label-xs">
                      {focusBlockContent.eyebrow}
                    </p>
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
                        onClick={() => handleViewChange('full')}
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
                  animKey={`${active.id}-${safeActiveBlock}-${active.activePillarCount}-${active.habitsPerPillar}`}
                  direction={direction}
                  controller={controller}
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
                    <p id="focus-nav-filled-count" className="mt-2 text-[11.5px] font-semibold tabular-nums text-ink">
                      {progress.filled}/{progress.total} habits · {active.activePillarCount}×{active.habitsPerPillar}
                    </p>
                  </div>
                  <MiniMap
                    grid={active}
                    activeBlock={safeActiveBlock}
                    onSelect={jumpToBlock}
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

        <p
          id="trust-strip"
          className="mt-3 text-center text-[11.5px] font-medium tracking-[0.015em] text-muted/75"
        >
          Free forever · No login · Lives on your device
        </p>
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

      {/* Modals (all history-backed so Browser Back closes them cleanly) */}
      <TemplateModal
        open={modal === 'template'}
        onClose={closeModal}
        currentPillars={active.activePillarCount}
        currentHabits={active.habitsPerPillar}
        onCreate={(tplId, pillars, habits, title) => {
          const tpl = TEMPLATES.find((t) => t.id === tplId)
          const native = tpl ? getTemplateNativeSize(tpl) : { pillars, habits }
          const finalP = tpl?.isExample ? Math.max(pillars, native.pillars) : pillars
          const finalH = tpl?.isExample ? Math.max(habits, native.habits) : habits
          store.createGrid(tplId, finalP, finalH, title)
          postPopOverrideRef.current = { view: isDesktop ? 'full' : 'focus', activeBlock: 4 }
          showToast(
            tpl?.isExample
              ? `Loaded full example (${finalP}×${finalH})`
              : `Created ${finalP}×${finalH} grid (${finalP * finalH} habits)`,
          )
        }}
      />

      <FillWithAIModal
        open={modal === 'ai'}
        onClose={closeModal}
        grid={active}
        onApply={(payload) => {
          store.applyAIFill(payload)
          if (safeActiveBlock !== 4 && POS_TO_IDX[safeActiveBlock] >= payload.detectedPillars) {
            postPopOverrideRef.current = { activeBlock: IDX_TO_POS[0] }
          }
          showToast(`Populated ${payload.detectedPillars}×${payload.detectedHabits} grid from AI JSON`)
        }}
      />

      <ExportStudioModal open={modal === 'export'} onClose={closeModal} grid={active} />

      <AboutModal
        open={modal === 'about'}
        onClose={closeModal}
        onOpenBackup={() => openModal('backup')}
        onToast={showToast}
      />

      <BackupModal open={modal === 'backup'} onClose={closeModal} store={store} onToast={showToast} />

      <QuickEditModal
        cell={quickEditCell}
        pillarTitle={quickEditCell && quickEditCell.pillarIndex >= 0 ? active.pillars[quickEditCell.pillarIndex]?.title : undefined}
        suggestions={quickEditSuggestions}
        onSave={handleQuickEditSave}
        onClose={closeModal}
        onZoomBlock={view === 'full' ? zoomFromQuickEdit : undefined}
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
