import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CellRef, Habit, MandalaGrid, Pillar, Template, ThemeId } from '../types/grid'
import { BLANK_TEMPLATE, EXAMPLE_FOCUS, LIFE_OS_EXAMPLE, TEMPLATES } from '../data/templates'

/* ───────────────────────── constants & ids ───────────────────────── */

const STORAGE_KEY = 'mandala.v1.grids'
const ACTIVE_KEY = 'mandala.v1.activeId'
const SEEDED_KEY = 'mandala.v1.seeded'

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
    // Center hub dots: each active pillar's dot lights up once it has at least one filled habit.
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

/* ───────────────────────── persistence ───────────────────────── */

function loadInitial(): { grids: MandalaGrid[]; activeId: string } {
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

export interface AIFillPayload {
  centerGoal?: string
  pillars: { title: string; habits: string[] }[]
  detectedPillars: number
  detectedHabits: number
}

/* ───────────────────────── the hook ───────────────────────── */

export function useMandalaStore() {
  const [state, setState] = useState(loadInitial)
  const { grids, activeId } = state
  const active = useMemo(() => grids.find((g) => g.id === activeId) ?? grids[0], [grids, activeId])
  const firstWrite = useRef(true)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(grids))
      localStorage.setItem(ACTIVE_KEY, activeId)
      if (firstWrite.current) {
        localStorage.setItem(SEEDED_KEY, '1')
        firstWrite.current = false
      }
    } catch {
      /* quota exceeded or private mode — app keeps working in-memory */
    }
  }, [grids, activeId])

  const patchActive = useCallback((fn: (g: MandalaGrid) => MandalaGrid) => {
    setState((s) => ({
      ...s,
      grids: s.grids.map((g) => (g.id === s.activeId ? { ...fn(g), updatedAt: Date.now() } : g)),
    }))
  }, [])

  const updatePillar = (g: MandalaGrid, p: number, fn: (pl: Pillar) => Pillar): MandalaGrid => ({
    ...g,
    pillars: g.pillars.map((pl, i) => (i === p ? fn(pl) : pl)),
  })

  const setCenterGoal = useCallback((text: string) => patchActive((g) => ({ ...g, centerGoal: text })), [patchActive])

  const setPillarTitle = useCallback(
    (p: number, text: string) => patchActive((g) => updatePillar(g, p, (pl) => ({ ...pl, title: text }))),
    [patchActive],
  )

  const setHabitText = useCallback(
    (p: number, h: number, text: string) =>
      patchActive((g) =>
        updatePillar(g, p, (pl) => ({
          ...pl,
          habits: pl.habits.map((hb, j) =>
            j === h ? { ...hb, text, isFocus: text.trim().length > 0 ? hb.isFocus : false } : hb,
          ),
        })),
      ),
    [patchActive],
  )

  const setCellText = useCallback(
    (ref: CellRef, text: string) => {
      if (ref.kind === 'center') setCenterGoal(text)
      else if (ref.habitIndex === -1) setPillarTitle(ref.pillarIndex, text)
      else setHabitText(ref.pillarIndex, ref.habitIndex, text)
    },
    [setCenterGoal, setPillarTitle, setHabitText],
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

  /** Resize active grid smoothly without losing any previously typed text. */
  const setGridSize = useCallback(
    (activePillarCount: number, habitsPerPillar: number) =>
      patchActive((g) => ({
        ...g,
        activePillarCount: clampPillars(activePillarCount),
        habitsPerPillar: clampHabits(habitsPerPillar),
      })),
    [patchActive],
  )

  const addPillar = useCallback(
    () => patchActive((g) => ({ ...g, activePillarCount: clampPillars(g.activePillarCount + 1) })),
    [patchActive],
  )

  const removePillar = useCallback(
    () => patchActive((g) => ({ ...g, activePillarCount: clampPillars(g.activePillarCount - 1) })),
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

  const selectGrid = useCallback((id: string) => setState((s) => ({ ...s, activeId: id })), [])

  const createGrid = useCallback((templateId: string, activePillarCount: number, habitsPerPillar: number, title?: string) => {
    const tpl = TEMPLATES.find((t) => t.id === templateId) ?? BLANK_TEMPLATE
    setState((s) => {
      const theme = s.grids.find((g) => g.id === s.activeId)?.theme ?? 'obsidian'
      const grid = buildGridFromTemplate(tpl, activePillarCount, habitsPerPillar, theme, title)
      return { grids: [grid, ...s.grids], activeId: grid.id }
    })
  }, [])

  const renameGrid = useCallback(
    (id: string, title: string) =>
      setState((s) => ({ ...s, grids: s.grids.map((g) => (g.id === id ? { ...g, title, updatedAt: Date.now() } : g)) })),
    [],
  )

  const duplicateGrid = useCallback((id: string) => {
    setState((s) => {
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
  }, [])

  const deleteGrid = useCallback((id: string) => {
    setState((s) => {
      const remaining = s.grids.filter((g) => g.id !== id)
      if (!remaining.length) {
        const fresh = buildStarterGrid()
        return { grids: [fresh], activeId: fresh.id }
      }
      return { grids: remaining, activeId: s.activeId === id ? remaining[0].id : s.activeId }
    })
  }, [])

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

  const restoreBackup = useCallback((incomingGrids: MandalaGrid[], incomingActiveId?: string) => {
    if (!incomingGrids.length) return
    const nextActiveId =
      incomingActiveId && incomingGrids.some((g) => g.id === incomingActiveId)
        ? incomingActiveId
        : incomingGrids[0].id
    setState({ grids: incomingGrids, activeId: nextActiveId })
  }, [])

  return {
    grids,
    active,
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
