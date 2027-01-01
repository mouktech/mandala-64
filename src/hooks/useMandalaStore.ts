import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CellRef, Habit, MandalaGrid, Pillar, Template, ThemeId } from '../types/grid'
import { BLANK_TEMPLATE, EXAMPLE_FOCUS, LIFE_OS_EXAMPLE, TEMPLATES } from '../data/templates'

/* ───────────────────────── constants & ids ───────────────────────── */

const STORAGE_KEY = 'mandala.v1.grids'
const ACTIVE_KEY = 'mandala.v1.activeId'
const SEEDED_KEY = 'mandala.v1.seeded'
export const SNAPSHOTS_KEY = 'mandala64:snapshots'
const MAX_HISTORY = 50
const MAX_SNAPSHOTS = 5
const TYPING_COALESCE_MS = 1200

/** Maps a 3×3 position (0..8, skipping center 4) to a pillar / habit index (0..7). */
export const POS_TO_IDX = [0, 1, 2, 3, -1, 4, 5, 6, 7] as const
/** Inverse of POS_TO_IDX: pillar / habit index (0..7) → 3×3 position. */
export const IDX_TO_POS = [0, 1, 2, 3, 5, 6, 7, 8] as const

/**
 * Symmetrical 3×3 visual placement for active pillar / habit counts 1..8 around center slot 4.
 * Every count preserves true Mandala symmetry with the Center Goal dead-center at (row 1, col 1).
 */
export const PILLAR_SLOT_MAPS: Record<number, readonly number[]> = {
  1: [1],
  2: [3, 5],
  3: [1, 6, 8], // Balanced triangle (Top, Bottom-Left, Bottom-Right)
  4: [1, 3, 5, 7], // Compass / Plus (Top, Left, Right, Bottom)
  5: [0, 1, 2, 6, 8], // Top row + Bottom corners
  6: [0, 1, 2, 6, 7, 8], // Top row (3) + Bottom row (3); Left & Right flank center
  7: [0, 1, 2, 3, 5, 6, 7], // 7 outer slots + Bottom-Right (8)
  8: [0, 1, 2, 3, 5, 6, 7, 8], // Classic full 8 outer slots
}

/** Returns which pillar index (0..count-1) occupies visual 3×3 slot `slot`, or -1 if unused. */
export function slotToPillarIndex(count: number, slot: number): number {
  const slots = PILLAR_SLOT_MAPS[clampPillars(count)] ?? PILLAR_SLOT_MAPS[8]
  return slots.indexOf(slot)
}

/** Maps a logical blockId (4 = Center Hub, IDX_TO_POS[p] = Pillar p) to its visual 3×3 slot (0..8). */
export function blockIdToVisualSlot(count: number, blockId: number): number {
  if (blockId === 4) return 4
  const p = POS_TO_IDX[blockId]
  const slots = PILLAR_SLOT_MAPS[clampPillars(count)] ?? PILLAR_SLOT_MAPS[8]
  return p >= 0 && p < slots.length ? slots[p] : 4
}

export const clampPillars = (n: number) => Math.max(1, Math.min(8, Math.round(n)))
export const clampHabits = (n: number) => Math.max(2, Math.min(8, Math.round(n)))

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

/* ───────────────────────── snapshot & history types ───────────────────────── */

export interface MandalaStateSnapshot {
  grids: MandalaGrid[]
  activeId: string
}

export interface LocalSnapshot {
  id: string
  createdAt: number
  reason: string
  chartTitle: string
  chartCount: number
  state: MandalaStateSnapshot
}

interface HistoryState {
  past: MandalaStateSnapshot[]
  present: MandalaStateSnapshot
  future: MandalaStateSnapshot[]
}

function cloneState(s: MandalaStateSnapshot): MandalaStateSnapshot {
  try {
    return structuredClone(s)
  } catch {
    return JSON.parse(JSON.stringify(s)) as MandalaStateSnapshot
  }
}

/* ───────────────────────── factories ───────────────────────── */

const makeHabit = (text = '', isFocus = false): Habit => ({ id: uid(), text, isFocus })

const makePillar = (title = '', habits: string[] = []): Pillar => ({
  id: uid(),
  title,
  isFocus: false,
  habits: Array.from({ length: 8 }, (_, i) => makeHabit(habits[i] ?? '')),
})

export function buildGridFromTemplate(
  template: Template,
  activePillarCount: number,
  habitsPerPillar: number,
  theme: ThemeId,
  title?: string,
): MandalaGrid {
  const now = Date.now()
  const pillars = template.pillars.map((p) => makePillar(p.title, p.habits))
  const grid: MandalaGrid = {
    id: uid(),
    title: title?.trim() || template.gridTitle,
    activePillarCount: clampPillars(activePillarCount),
    habitsPerPillar: clampHabits(habitsPerPillar),
    centerGoal: template.centerGoal,
    pillars,
    theme,
    createdAt: now,
    updatedAt: now,
  }
  if (template.id === LIFE_OS_EXAMPLE.id) {
    for (const [p, h] of EXAMPLE_FOCUS) {
      if (p < grid.activePillarCount && h < grid.habitsPerPillar) {
        grid.pillars[p].habits[h].isFocus = true
      }
    }
  }
  return grid
}

/** First-load starter: calm, empty Lite grid (3 pillars × 3 habits = 9 habits). */
function buildStarterGrid(): MandalaGrid {
  return buildGridFromTemplate(BLANK_TEMPLATE, 3, 3, 'obsidian', 'My 2027 Mandala')
}

/** Defensive normaliser — backward compatible with legacy localStorage grids (defaults to 8×8). */
export function normalizeGrid(raw: unknown): MandalaGrid | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<MandalaGrid> & Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const rawPillars = Array.isArray(r.pillars) ? r.pillars : []
  const pillars: Pillar[] = Array.from({ length: 8 }, (_, i) => {
    const p = (rawPillars[i] ?? {}) as Partial<Pillar>
    const rawHabits = Array.isArray(p.habits) ? p.habits : []
    return {
      id: str(p.id) || uid(),
      title: str(p.title),
      isFocus: !!p.isFocus,
      habits: Array.from({ length: 8 }, (_, j) => {
        const h = (rawHabits[j] ?? {}) as Partial<Habit> | string
        if (typeof h === 'string') return makeHabit(h)
        const text = str(h.text)
        return { id: str(h.id) || uid(), text, isFocus: Boolean(h.isFocus && text.trim().length > 0) }
      }),
    }
  })
  const theme: ThemeId = r.theme === 'paper' || r.theme === 'mono' ? r.theme : 'obsidian'
  const activePillarCount =
    typeof r.activePillarCount === 'number' && Number.isFinite(r.activePillarCount)
      ? clampPillars(r.activePillarCount)
      : 8
  const habitsPerPillar =
    typeof r.habitsPerPillar === 'number' && Number.isFinite(r.habitsPerPillar)
      ? clampHabits(r.habitsPerPillar)
      : 8

  return {
    id: str(r.id) || uid(),
    title: str(r.title) || 'Untitled Mandala',
    activePillarCount,
    habitsPerPillar,
    centerGoal: str(r.centerGoal),
    pillars,
    theme,
    createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : Date.now(),
  }
}

/* ───────────────────────── pure grid helpers ───────────────────────── */

export const fullKey = (block: number, cell: number) => `f-${block}-${cell}`

/** Returns the Center Goal cell + active pillar mirror cells (length = 1 + activePillarCount). */
export function getCenterHubCells(grid: MandalaGrid): { center: CellRef; pillars: CellRef[] } {
  const center: CellRef = {
    key: fullKey(4, 4),
    block: 4,
    cell: 4,
    kind: 'center',
    pillarIndex: -1,
    habitIndex: -1,
    text: grid.centerGoal,
    placeholder: "What's your main goal for 2027?",
    isFocus: false,
    focusable: false,
  }
  const pillars: CellRef[] = Array.from({ length: grid.activePillarCount }, (_, p) => {
    const cell = IDX_TO_POS[p]
    return {
      key: fullKey(4, cell),
      block: 4,
      cell,
      kind: 'pillar',
      pillarIndex: p,
      habitIndex: -1,
      text: grid.pillars[p].title,
      placeholder: `Pillar ${p + 1}`,
      isFocus: false,
      focusable: false,
    }
  })
  return { center, pillars }
}

/** Returns the Pillar header cell + its active habit cells (length = habitsPerPillar). */
export function getPillarBlockCells(grid: MandalaGrid, pillarIndex: number): { header: CellRef; habits: CellRef[] } {
  const block = IDX_TO_POS[pillarIndex]
  const pillar = grid.pillars[pillarIndex]
  const header: CellRef = {
    key: fullKey(block, 4),
    block,
    cell: 4,
    kind: 'pillar',
    pillarIndex,
    habitIndex: -1,
    text: pillar.title,
    placeholder: `Pillar ${pillarIndex + 1}`,
    isFocus: false,
    focusable: false,
  }
  const habits: CellRef[] = Array.from({ length: grid.habitsPerPillar }, (_, h) => {
    const cell = IDX_TO_POS[h]
    const habit = pillar.habits[h]
    return {
      key: fullKey(block, cell),
      block,
      cell,
      kind: 'habit',
      pillarIndex,
      habitIndex: h,
      text: habit.text,
      placeholder: `Habit ${h + 1}`,
      isFocus: Boolean(habit.isFocus && habit.text.trim().length > 0),
      focusable: true,
    }
  })
  return { header, habits }
}

/** Resolves all 9 cells in classic 3×3 order for a block (used by Classic 8×8 layout). */
export function getBlockCells(grid: MandalaGrid, block: number): CellRef[] {
  return Array.from({ length: 9 }, (_, cell): CellRef => {
    const key = fullKey(block, cell)
    if (block === 4) {
      if (cell === 4) {
        return {
          key,
          block,
          cell,
          kind: 'center',
          pillarIndex: -1,
          habitIndex: -1,
          text: grid.centerGoal,
          placeholder: "What's your main goal for 2027?",
          isFocus: false,
          focusable: false,
        }
      }
      const p = POS_TO_IDX[cell]
      return {
        key,
        block,
        cell,
        kind: 'pillar',
        pillarIndex: p,
        habitIndex: -1,
        text: grid.pillars[p].title,
        placeholder: `Pillar ${p + 1}`,
        isFocus: false,
        focusable: false,
      }
    }
    const p = POS_TO_IDX[block]
    const pillar = grid.pillars[p]
    if (cell === 4) {
      return {
        key,
        block,
        cell,
        kind: 'pillar',
        pillarIndex: p,
        habitIndex: -1,
        text: pillar.title,
        placeholder: `Pillar ${p + 1}`,
        isFocus: false,
        focusable: false,
      }
    }
    const h = POS_TO_IDX[cell]
    const habit = pillar.habits[h]
    return {
      key,
      block,
      cell,
      kind: 'habit',
      pillarIndex: p,
      habitIndex: h,
      text: habit.text,
      placeholder: `Habit ${h + 1}`,
      isFocus: Boolean(habit.isFocus && habit.text.trim().length > 0),
      focusable: true,
    }
  })
}

export function cellFromKey(grid: MandalaGrid, key: string | null): CellRef | null {
  if (!key) return null
  const parts = key.split('-')
  if (parts[0] === 'f') return getBlockCells(grid, Number(parts[1]))[Number(parts[2])] ?? null
  return null
}

/** Active block IDs: Center (4) + each active pillar block IDX_TO_POS[0..activePillarCount-1]. */
export function activeBlockIds(grid: MandalaGrid): number[] {
  return [4, ...Array.from({ length: grid.activePillarCount }, (_, p) => IDX_TO_POS[p])]
}

/** Ordered list of editable keys for Tab navigation in the current view. */
export function orderedKeys(grid: MandalaGrid, view: 'focus' | 'full', block: number): string[] {
  const keysForBlock = (b: number): string[] => {
    if (b === 4) {
      const { center, pillars } = getCenterHubCells(grid)
      return [center.key, ...pillars.map((c) => c.key)]
    }
    const p = POS_TO_IDX[b]
    if (p < 0 || p >= grid.activePillarCount) return []
    const { header, habits } = getPillarBlockCells(grid, p)
    return [header.key, ...habits.map((c) => c.key)]
  }
  if (view === 'focus') return keysForBlock(block)
  return activeBlockIds(grid).flatMap(keysForBlock)
}

/** Active habit filled status for a single pillar (never counts pillar title as a habit). */
export function pillarFilledCount(grid: MandalaGrid, pillarIndex: number): { filled: number; total: number } {
  const pillar = grid.pillars[pillarIndex]
  const total = grid.habitsPerPillar
  if (!pillar || pillarIndex < 0 || pillarIndex >= grid.activePillarCount) return { filled: 0, total }
  let filled = 0
  for (let h = 0; h < total; h++) {
    if (pillar.habits[h].text.trim().length > 0) filled++
  }
  return { filled, total }
}

/** Filled status for MiniMap progress dots — pillar blocks strictly track habits only (never titles). */
export function blockFilled(grid: MandalaGrid, block: number): boolean[] {
  if (block === 4) {
    return Array.from({ length: grid.activePillarCount }, (_, p) => pillarFilledCount(grid, p).filled > 0)
  }
  const p = POS_TO_IDX[block]
  if (p < 0 || p >= grid.activePillarCount) return []
  const { habits } = getPillarBlockCells(grid, p)
  return habits.map((c) => c.text.trim().length > 0)
}

/** Focus habits count across active pillars & active non-empty habits only. */
export function focusCount(grid: MandalaGrid): number {
  let count = 0
  for (let p = 0; p < grid.activePillarCount; p++) {
    for (let h = 0; h < grid.habitsPerPillar; h++) {
      const hb = grid.pillars[p].habits[h]
      if (hb.isFocus && hb.text.trim().length > 0) count++
    }
  }
  return count
}

/** Active non-empty habits filled vs active habit slots (never includes core goal or pillar titles). */
export function filledCount(grid: MandalaGrid): { filled: number; total: number } {
  let filled = 0
  for (let p = 0; p < grid.activePillarCount; p++) {
    for (let h = 0; h < grid.habitsPerPillar; h++) {
      if (grid.pillars[p].habits[h].text.trim().length > 0) filled++
    }
  }
  return { filled, total: grid.activePillarCount * grid.habitsPerPillar }
}

/** True when the active grid has zero user-entered text (goal, active pillars, and active habits all blank). */
export function isGridBlank(grid: MandalaGrid): boolean {
  if (grid.centerGoal.trim()) return false
  for (let p = 0; p < grid.activePillarCount; p++) {
    if (grid.pillars[p].title.trim()) return false
    for (let h = 0; h < grid.habitsPerPillar; h++) {
      if (grid.pillars[p].habits[h].text.trim()) return false
    }
  }
  return true
}

/** True when shrinking to (nextP, nextH) hides any pillar title or habit that currently has text. */
export function wouldShrinkDropContent(grid: MandalaGrid, nextP: number, nextH: number): boolean {
  const clampedP = clampPillars(nextP)
  const clampedH = clampHabits(nextH)
  if (clampedP < grid.activePillarCount) {
    for (let p = clampedP; p < grid.activePillarCount; p++) {
      if (grid.pillars[p].title.trim()) return true
      for (let h = 0; h < grid.habitsPerPillar; h++) {
        if (grid.pillars[p].habits[h].text.trim()) return true
      }
    }
  }
  if (clampedH < grid.habitsPerPillar) {
    const checkP = Math.min(grid.activePillarCount, clampedP)
    for (let p = 0; p < checkP; p++) {
      for (let h = clampedH; h < grid.habitsPerPillar; h++) {
        if (grid.pillars[p].habits[h].text.trim()) return true
      }
    }
  }
  return false
}

/* ───────────────────────── persistence & snapshots ───────────────────────── */

function loadInitial(): MandalaStateSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      const grids = (Array.isArray(parsed) ? parsed : []).map(normalizeGrid).filter(Boolean) as MandalaGrid[]
      if (grids.length) {
        const stored = localStorage.getItem(ACTIVE_KEY)
        const activeId = grids.some((g) => g.id === stored) ? (stored as string) : grids[0].id
        return { grids, activeId }
      }
    }
  } catch {
    /* corrupted storage → clean blank starter */
  }
  const starter = buildStarterGrid()
  return { grids: [starter], activeId: starter.id }
}

function loadSnapshots(): LocalSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const result: LocalSnapshot[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const r = item as Record<string, unknown>
      const st = r.state as Record<string, unknown> | undefined
      if (!st || !Array.isArray(st.grids)) continue
      const grids = st.grids.map(normalizeGrid).filter(Boolean) as MandalaGrid[]
      if (!grids.length) continue
      const activeId = typeof st.activeId === 'string' && grids.some((g) => g.id === st.activeId) ? st.activeId : grids[0].id
      const activeGrid = grids.find((g) => g.id === activeId) ?? grids[0]
      result.push({
        id: typeof r.id === 'string' && r.id ? r.id : uid(),
        createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
        reason: typeof r.reason === 'string' && r.reason ? r.reason : 'Automatic snapshot',
        chartTitle: typeof r.chartTitle === 'string' && r.chartTitle ? r.chartTitle : activeGrid.title,
        chartCount: typeof r.chartCount === 'number' ? r.chartCount : grids.length,
        state: { grids, activeId },
      })
    }
    return result.slice(0, MAX_SNAPSHOTS)
  } catch {
    return []
  }
}

/** Fail-soft snapshot writer: drops oldest snapshots first on quota error and never blocks editing. */
function persistSnapshots(list: LocalSnapshot[]): { saved: LocalSnapshot[]; quotaHit: boolean } {
  let candidate = list.slice(0, MAX_SNAPSHOTS)
  let quotaHit = false
  while (candidate.length > 0) {
    try {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(candidate))
      return { saved: candidate, quotaHit }
    } catch {
      quotaHit = true
      candidate = candidate.slice(0, candidate.length - 1)
    }
  }
  try {
    localStorage.removeItem(SNAPSHOTS_KEY)
  } catch {
    /* ignore */
  }
  return { saved: [], quotaHit }
}

export interface AIFillPayload {
  centerGoal?: string
  pillars: { title: string; habits: string[] }[]
  detectedPillars: number
  detectedHabits: number
}

/* ───────────────────────── the hook ───────────────────────── */

export function useMandalaStore() {
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: loadInitial(),
    future: [],
  }))
  const [snapshots, setSnapshots] = useState<LocalSnapshot[]>(loadSnapshots)
  const [storageWarning, setStorageWarning] = useState<string | null>(null)

  const { grids, activeId } = history.present
  const presentRef = useRef<MandalaStateSnapshot>(history.present)
  const snapshotsRef = useRef<LocalSnapshot[]>(snapshots)
  const typingRef = useRef<{ key: string; gridId: string; lastTs: number } | null>(null)
  const quotaNoticeShownRef = useRef(false)
  const firstWrite = useRef(true)

  const active = useMemo(() => grids.find((g) => g.id === activeId) ?? grids[0], [grids, activeId])

  useEffect(() => {
    presentRef.current = history.present
  }, [history.present])

  useEffect(() => {
    snapshotsRef.current = snapshots
  }, [snapshots])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(grids))
      localStorage.setItem(ACTIVE_KEY, activeId)
      if (firstWrite.current) {
        localStorage.setItem(SEEDED_KEY, '1')
        firstWrite.current = false
      }
    } catch {
      // Fail-soft: trim local snapshots first to reclaim space, never block editing.
      const trimmed = snapshotsRef.current.slice(0, Math.max(0, snapshotsRef.current.length - 1))
      persistSnapshots(trimmed)
      setSnapshots(trimmed)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(grids))
        localStorage.setItem(ACTIVE_KEY, activeId)
      } catch {
        if (!quotaNoticeShownRef.current) {
          quotaNoticeShownRef.current = true
          setStorageWarning('Browser storage is full — export a JSON backup to avoid losing changes.')
        }
      }
    }
  }, [grids, activeId])

  const clearStorageWarning = useCallback(() => setStorageWarning(null), [])

  /** Saves a timestamped snapshot of the current state (newest first, max 5, fail-soft on quota). */
  const saveSnapshot = useCallback((reason: string, overrideState?: MandalaStateSnapshot) => {
    const src = cloneState(overrideState ?? presentRef.current)
    const activeGrid = src.grids.find((g) => g.id === src.activeId) ?? src.grids[0]
    const entry: LocalSnapshot = {
      id: uid(),
      createdAt: Date.now(),
      reason,
      chartTitle: activeGrid?.title || 'Untitled Mandala',
      chartCount: src.grids.length,
      state: src,
    }
    const nextList = [entry, ...snapshotsRef.current].slice(0, MAX_SNAPSHOTS)
    const { saved, quotaHit } = persistSnapshots(nextList)
    snapshotsRef.current = saved
    setSnapshots(saved)
    if (quotaHit && !quotaNoticeShownRef.current) {
      quotaNoticeShownRef.current = true
      setStorageWarning('Browser storage is nearly full — older snapshots were trimmed.')
    }
  }, [])

  const deleteSnapshot = useCallback((snapshotId: string) => {
    const next = snapshotsRef.current.filter((s) => s.id !== snapshotId)
    const { saved } = persistSnapshots(next)
    snapshotsRef.current = saved
    setSnapshots(saved)
  }, [])

  const commitTypingSession = useCallback(() => {
    typingRef.current = null
  }, [])

  /** Apply a discrete undoable state transition (pushes previous present to past, clears future). */
  const commitState = useCallback((fn: (s: MandalaStateSnapshot) => MandalaStateSnapshot) => {
    typingRef.current = null
    setHistory((h) => {
      const next = fn(h.present)
      if (next === h.present) return h
      const past = [...h.past, cloneState(h.present)]
      if (past.length > MAX_HISTORY) past.shift()
      return { past, present: next, future: [] }
    })
  }, [])

  /** Apply a coalesced typing edit in a single cell (one undo entry per typing burst). */
  const commitTypingEdit = useCallback(
    (cellKey: string, fn: (s: MandalaStateSnapshot) => MandalaStateSnapshot) => {
      const now = Date.now()
      const gridId = presentRef.current.activeId
      const cur = typingRef.current
      const coalesce = Boolean(
        cur && cur.key === cellKey && cur.gridId === gridId && now - cur.lastTs <= TYPING_COALESCE_MS,
      )
      typingRef.current = { key: cellKey, gridId, lastTs: now }

      setHistory((h) => {
        const next = fn(h.present)
        if (next === h.present) return h
        if (coalesce) {
          return { past: h.past, present: next, future: [] }
        }
        const past = [...h.past, cloneState(h.present)]
        if (past.length > MAX_HISTORY) past.shift()
        return { past, present: next, future: [] }
      })
    },
    [],
  )

  const undo = useCallback((): boolean => {
    typingRef.current = null
    let didUndo = false
    setHistory((h) => {
      if (!h.past.length) return h
      didUndo = true
      const prev = h.past[h.past.length - 1]
      const future = [...h.future, cloneState(h.present)]
      if (future.length > MAX_HISTORY) future.shift()
      return {
        past: h.past.slice(0, -1),
        present: cloneState(prev),
        future,
      }
    })
    return didUndo
  }, [])

  const redo = useCallback((): boolean => {
    typingRef.current = null
    let didRedo = false
    setHistory((h) => {
      if (!h.future.length) return h
      didRedo = true
      const next = h.future[h.future.length - 1]
      const past = [...h.past, cloneState(h.present)]
      if (past.length > MAX_HISTORY) past.shift()
      return {
        past,
        present: cloneState(next),
        future: h.future.slice(0, -1),
      }
    })
    return didRedo
  }, [])

  const patchActive = useCallback(
    (fn: (g: MandalaGrid) => MandalaGrid) => {
      commitState((s) => ({
        ...s,
        grids: s.grids.map((g) => (g.id === s.activeId ? { ...fn(g), updatedAt: Date.now() } : g)),
      }))
    },
    [commitState],
  )

  const updatePillar = (g: MandalaGrid, p: number, fn: (pl: Pillar) => Pillar): MandalaGrid => ({
    ...g,
    pillars: g.pillars.map((pl, i) => (i === p ? fn(pl) : pl)),
  })

  const setCellText = useCallback(
    (ref: CellRef, text: string) => {
      commitTypingEdit(ref.key, (s) => ({
        ...s,
        grids: s.grids.map((g) => {
          if (g.id !== s.activeId) return g
          const updatedAt = Date.now()
          if (ref.kind === 'center') return { ...g, centerGoal: text, updatedAt }
          if (ref.habitIndex === -1) {
            return { ...updatePillar(g, ref.pillarIndex, (pl) => ({ ...pl, title: text })), updatedAt }
          }
          return {
            ...updatePillar(g, ref.pillarIndex, (pl) => ({
              ...pl,
              habits: pl.habits.map((hb, j) =>
                j === ref.habitIndex ? { ...hb, text, isFocus: text.trim().length > 0 ? hb.isFocus : false } : hb,
              ),
            })),
            updatedAt,
          }
        }),
      }))
    },
    [commitTypingEdit],
  )

  const toggleCellFocus = useCallback(
    (ref: CellRef) => {
      if (!ref.focusable || ref.habitIndex === -1) return
      patchActive((g) =>
        updatePillar(g, ref.pillarIndex, (pl) => ({
          ...pl,
          habits: pl.habits.map((hb, j) => {
            if (j !== ref.habitIndex) return hb
            if (!hb.text.trim()) return { ...hb, isFocus: false }
            return { ...hb, isFocus: !hb.isFocus }
          }),
        })),
      )
    },
    [patchActive],
  )

  const setTheme = useCallback((theme: ThemeId) => patchActive((g) => ({ ...g, theme })), [patchActive])

  /** Resize active grid smoothly; auto-snapshots before shrinking when content would be hidden. */
  const setGridSize = useCallback(
    (activePillarCount: number, habitsPerPillar: number): { droppedContent: boolean } => {
      const cur = presentRef.current
      const curGrid = cur.grids.find((g) => g.id === cur.activeId) ?? cur.grids[0]
      const nextP = clampPillars(activePillarCount)
      const nextH = clampHabits(habitsPerPillar)
      if (!curGrid || (curGrid.activePillarCount === nextP && curGrid.habitsPerPillar === nextH)) {
        return { droppedContent: false }
      }
      const droppedContent = wouldShrinkDropContent(curGrid, nextP, nextH)
      if (droppedContent) {
        saveSnapshot(`Before shrinking to ${nextP}×${nextH}`)
      }
      patchActive((g) => ({
        ...g,
        activePillarCount: nextP,
        habitsPerPillar: nextH,
      }))
      return { droppedContent }
    },
    [patchActive, saveSnapshot],
  )

  const addPillar = useCallback(
    () => patchActive((g) => ({ ...g, activePillarCount: clampPillars(g.activePillarCount + 1) })),
    [patchActive],
  )

  const removePillar = useCallback((): { droppedContent: boolean } => {
    const cur = presentRef.current
    const curGrid = cur.grids.find((g) => g.id === cur.activeId) ?? cur.grids[0]
    if (!curGrid || curGrid.activePillarCount <= 1) return { droppedContent: false }
    const nextP = clampPillars(curGrid.activePillarCount - 1)
    const droppedContent = wouldShrinkDropContent(curGrid, nextP, curGrid.habitsPerPillar)
    if (droppedContent) {
      saveSnapshot(`Before removing Pillar ${curGrid.activePillarCount}`)
    }
    patchActive((g) => ({ ...g, activePillarCount: clampPillars(g.activePillarCount - 1) }))
    return { droppedContent }
  }, [patchActive, saveSnapshot])

  /* ── drag & keyboard reorder (each completed reorder = 1 undo step) ── */

  /** Reorders a habit within its pillar (splice) OR moves/swaps across pillars (star travels with habit). */
  const moveOrSwapHabit = useCallback(
    (fromPillar: number, fromHabit: number, toPillar: number, toHabit: number): 'none' | 'reordered' | 'moved' | 'swapped' => {
      const cur = presentRef.current
      const curGrid = cur.grids.find((g) => g.id === cur.activeId) ?? cur.grids[0]
      if (!curGrid) return 'none'
      if (
        fromPillar < 0 ||
        fromPillar >= curGrid.activePillarCount ||
        toPillar < 0 ||
        toPillar >= curGrid.activePillarCount ||
        fromHabit < 0 ||
        fromHabit >= curGrid.habitsPerPillar ||
        toHabit < 0 ||
        toHabit >= curGrid.habitsPerPillar
      ) {
        return 'none'
      }
      if (fromPillar === toPillar && fromHabit === toHabit) return 'none'

      if (fromPillar === toPillar) {
        patchActive((g) =>
          updatePillar(g, fromPillar, (pl) => {
            const next = [...pl.habits]
            const [moved] = next.splice(fromHabit, 1)
            next.splice(toHabit, 0, moved)
            return { ...pl, habits: next }
          }),
        )
        return 'reordered'
      }

      const destHabit = curGrid.pillars[toPillar].habits[toHabit]
      const destOccupied = destHabit.text.trim().length > 0

      patchActive((g) => {
        const src = g.pillars[fromPillar].habits[fromHabit]
        const dst = g.pillars[toPillar].habits[toHabit]
        const replacementForFrom: Habit = destOccupied ? { ...dst } : { id: uid(), text: '', isFocus: false }
        const replacementForTo: Habit = { ...src }

        return {
          ...g,
          pillars: g.pillars.map((pl, idx) => {
            if (idx === fromPillar) {
              return { ...pl, habits: pl.habits.map((h, j) => (j === fromHabit ? replacementForFrom : h)) }
            }
            if (idx === toPillar) {
              return { ...pl, habits: pl.habits.map((h, j) => (j === toHabit ? replacementForTo : h)) }
            }
            return pl
          }),
        }
      })

      return destOccupied ? 'swapped' : 'moved'
    },
    [patchActive],
  )

  /** Moves a habit into another pillar (first empty slot if available, otherwise swaps with the last active slot). */
  const moveHabitToPillar = useCallback(
    (fromPillar: number, fromHabit: number, toPillar: number): 'none' | 'moved' | 'swapped' => {
      const cur = presentRef.current
      const curGrid = cur.grids.find((g) => g.id === cur.activeId) ?? cur.grids[0]
      if (!curGrid || fromPillar === toPillar || toPillar < 0 || toPillar >= curGrid.activePillarCount) {
        return 'none'
      }
      const targetHabits = curGrid.pillars[toPillar].habits.slice(0, curGrid.habitsPerPillar)
      const emptyIdx = targetHabits.findIndex((h) => !h.text.trim())
      const destSlot = emptyIdx !== -1 ? emptyIdx : curGrid.habitsPerPillar - 1
      const outcome = moveOrSwapHabit(fromPillar, fromHabit, toPillar, destSlot)
      return outcome === 'moved' || outcome === 'swapped' ? outcome : 'none'
    },
    [moveOrSwapHabit],
  )

  /** Reorders active pillars (1 undo step); updates Overview, Center Hub, Focus nav, and exports immediately. */
  const reorderPillars = useCallback(
    (fromIndex: number, toIndex: number): boolean => {
      const cur = presentRef.current
      const curGrid = cur.grids.find((g) => g.id === cur.activeId) ?? cur.grids[0]
      if (
        !curGrid ||
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= curGrid.activePillarCount ||
        toIndex >= curGrid.activePillarCount
      ) {
        return false
      }
      patchActive((g) => {
        const activeSlice = g.pillars.slice(0, g.activePillarCount)
        const inactiveSlice = g.pillars.slice(g.activePillarCount)
        const [moved] = activeSlice.splice(fromIndex, 1)
        activeSlice.splice(toIndex, 0, moved)
        return { ...g, pillars: [...activeSlice, ...inactiveSlice] }
      })
      return true
    },
    [patchActive],
  )

  /** Populate from AI JSON and auto-adjust activePillarCount / habitsPerPillar to match pasted data. */
  const applyAIFill = useCallback(
    (data: AIFillPayload) =>
      patchActive((g) => {
        const pillars = g.pillars.map((pl, i) => {
          const src = data.pillars[i]
          if (!src) return pl
          return {
            ...pl,
            title: src.title?.trim() || pl.title,
            habits: pl.habits.map((hb, j) => {
              const t = src.habits?.[j]?.trim()
              return t ? { ...hb, text: t } : hb
            }),
          }
        })
        return {
          ...g,
          centerGoal: g.centerGoal.trim() || data.centerGoal?.trim() || g.centerGoal,
          activePillarCount: clampPillars(data.detectedPillars),
          habitsPerPillar: clampHabits(data.detectedHabits),
          pillars,
        }
      }),
    [patchActive],
  )

  /* ── grid management ── */

  const selectGrid = useCallback((id: string) => {
    typingRef.current = null
    setHistory((h) => {
      if (h.present.activeId === id) return h
      return { ...h, present: { ...h.present, activeId: id } }
    })
  }, [])

  const createGrid = useCallback(
    (templateId: string, activePillarCount: number, habitsPerPillar: number, title?: string): { hadExistingContent: boolean } => {
      const tpl = TEMPLATES.find((t) => t.id === templateId) ?? BLANK_TEMPLATE
      const cur = presentRef.current
      const curGrid = cur.grids.find((g) => g.id === cur.activeId) ?? cur.grids[0]
      const hadExistingContent = Boolean(curGrid && !isGridBlank(curGrid))
      if (hadExistingContent) {
        saveSnapshot(`Before loading ${tpl.isExample ? tpl.name : 'new chart'}`)
      }
      commitState((s) => {
        const theme = s.grids.find((g) => g.id === s.activeId)?.theme ?? 'obsidian'
        const grid = buildGridFromTemplate(tpl, activePillarCount, habitsPerPillar, theme, title)
        return { grids: [grid, ...s.grids], activeId: grid.id }
      })
      return { hadExistingContent }
    },
    [commitState, saveSnapshot],
  )

  const renameGrid = useCallback(
    (id: string, title: string) =>
      commitState((s) => ({
        ...s,
        grids: s.grids.map((g) => (g.id === id ? { ...g, title, updatedAt: Date.now() } : g)),
      })),
    [commitState],
  )

  const duplicateGrid = useCallback(
    (id: string) => {
      commitState((s) => {
        const src = s.grids.find((g) => g.id === id)
        if (!src) return s
        const now = Date.now()
        const copy: MandalaGrid = {
          ...src,
          id: uid(),
          title: `${src.title} (copy)`,
          createdAt: now,
          updatedAt: now,
          pillars: src.pillars.map((p) => ({ ...p, id: uid(), habits: p.habits.map((h) => ({ ...h, id: uid() })) })),
        }
        const idx = s.grids.findIndex((g) => g.id === id)
        const next = [...s.grids]
        next.splice(idx + 1, 0, copy)
        return { grids: next, activeId: copy.id }
      })
    },
    [commitState],
  )

  const deleteGrid = useCallback(
    (id: string) => {
      const cur = presentRef.current
      const target = cur.grids.find((g) => g.id === id)
      saveSnapshot(`Before deleting “${target?.title || 'chart'}”`)
      commitState((s) => {
        const remaining = s.grids.filter((g) => g.id !== id)
        if (!remaining.length) {
          const fresh = buildStarterGrid()
          return { grids: [fresh], activeId: fresh.id }
        }
        return { grids: remaining, activeId: s.activeId === id ? remaining[0].id : s.activeId }
      })
    },
    [commitState, saveSnapshot],
  )

  const exportBackup = useCallback(() => {
    const payload = {
      app: 'mandala-64',
      version: 1,
      exportedAt: new Date().toISOString(),
      activeId,
      grids,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mandala-64-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [grids, activeId])

  const restoreBackup = useCallback(
    (incomingGrids: MandalaGrid[], incomingActiveId?: string) => {
      if (!incomingGrids.length) return
      saveSnapshot('Before JSON import')
      const nextActiveId =
        incomingActiveId && incomingGrids.some((g) => g.id === incomingActiveId)
          ? incomingActiveId
          : incomingGrids[0].id
      commitState(() => ({ grids: incomingGrids, activeId: nextActiveId }))
    },
    [commitState, saveSnapshot],
  )

  const restoreSnapshot = useCallback(
    (snapshotId: string): LocalSnapshot | null => {
      const snap = snapshotsRef.current.find((s) => s.id === snapshotId)
      if (!snap) return null
      const restored = cloneState(snap.state)
      commitState(() => restored)
      return snap
    },
    [commitState],
  )

  return {
    grids,
    active,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undoCount: history.past.length,
    redoCount: history.future.length,
    undo,
    redo,
    commitTypingSession,
    snapshots,
    saveSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    storageWarning,
    clearStorageWarning,
    selectGrid,
    createGrid,
    renameGrid,
    duplicateGrid,
    deleteGrid,
    exportBackup,
    restoreBackup,
    setCellText,
    toggleCellFocus,
    setTheme,
    setGridSize,
    addPillar,
    removePillar,
    moveOrSwapHabit,
    moveHabitToPillar,
    reorderPillars,
    applyAIFill,
  }
}

export interface ParsedBackup {
  grids: MandalaGrid[]
  activeId: string
  exportedAt?: string
}

function isValidRawPillar(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const p = raw as Record<string, unknown>
  if ('title' in p && p.title !== undefined && typeof p.title !== 'string') return false
  if ('habits' in p && p.habits !== undefined && !Array.isArray(p.habits)) return false
  if (Array.isArray(p.habits)) {
    const validHabits = p.habits.every(
      (h) =>
        typeof h === 'string' ||
        (h !== null &&
          typeof h === 'object' &&
          !Array.isArray(h) &&
          (!('text' in (h as Record<string, unknown>)) || typeof (h as Record<string, unknown>).text === 'string')),
    )
    if (!validHabits) return false
  }
  return 'title' in p || Array.isArray(p.habits)
}

function isValidRawGrid(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.pillars) || r.pillars.length === 0) return false
  if (!r.pillars.every(isValidRawPillar)) return false
  return typeof r.title === 'string' || typeof r.centerGoal === 'string'
}

/** Regenerates any colliding grid, pillar, or habit IDs inside an imported backup while keeping the first occurrence intact. */
function deduplicateBackupIds(grids: MandalaGrid[]): MandalaGrid[] {
  const seenGrids = new Set<string>()
  const seenPillars = new Set<string>()
  const seenHabits = new Set<string>()

  const unique = (id: string, seen: Set<string>) => {
    let next = id && !seen.has(id) ? id : uid()
    while (seen.has(next)) next = uid()
    seen.add(next)
    return next
  }

  return grids.map((g) => ({
    ...g,
    id: unique(g.id, seenGrids),
    pillars: g.pillars.map((p) => ({
      ...p,
      id: unique(p.id, seenPillars),
      habits: p.habits.map((h) => ({
        ...h,
        id: unique(h.id, seenHabits),
      })),
    })),
  }))
}

/** Validates a JSON backup string strictly before any overwrite occurs. */
export function parseBackupFile(text: string): { ok: true; data: ParsedBackup } | { ok: false; error: string } {
  if (!text || !text.trim()) {
    return { ok: false, error: 'This file is empty. Please choose a valid Mandala 64 .json backup.' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Invalid or truncated JSON file. Please choose an unmodified Mandala 64 .json backup.' }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'This file does not contain a valid Mandala 64 backup.' }
  }

  const obj = parsed as Record<string, unknown>
  if (!Array.isArray(parsed)) {
    if (obj.app !== undefined && obj.app !== 'mandala-64') {
      return { ok: false, error: 'This JSON file belongs to a different app and is not a Mandala 64 backup.' }
    }
    if (
      obj.version !== undefined &&
      (typeof obj.version !== 'number' || !Number.isFinite(obj.version) || obj.version < 1)
    ) {
      return { ok: false, error: 'Unsupported backup version. Please export a fresh Mandala 64 backup.' }
    }
  }

  let rawList: unknown[]
  let preferredActiveId: string | undefined
  let exportedAt: string | undefined

  if (Array.isArray(parsed)) {
    rawList = parsed
  } else if (Array.isArray(obj.grids)) {
    rawList = obj.grids
    if (typeof obj.activeId === 'string') preferredActiveId = obj.activeId
    if (typeof obj.exportedAt === 'string') exportedAt = obj.exportedAt
  } else if (isValidRawGrid(parsed)) {
    rawList = [parsed]
  } else {
    return { ok: false, error: 'Unrecognized backup format. Expected a Mandala 64 backup with saved grids and pillars.' }
  }

  if (!rawList.length || !rawList.every(isValidRawGrid)) {
    return { ok: false, error: 'Backup appears corrupted or incomplete (missing valid pillars/habits).' }
  }

  const normalized = deduplicateBackupIds(rawList.map(normalizeGrid).filter(Boolean) as MandalaGrid[])
  if (!normalized.length) {
    return { ok: false, error: 'No valid charts were found in this backup file.' }
  }

  const activeId =
    preferredActiveId && normalized.some((g) => g.id === preferredActiveId) ? preferredActiveId : normalized[0].id

  return { ok: true, data: { grids: normalized, activeId, exportedAt } }
}

export type MandalaStore = ReturnType<typeof useMandalaStore>
