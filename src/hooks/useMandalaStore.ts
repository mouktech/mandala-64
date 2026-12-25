import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CellRef, GridMode, Habit, MandalaGrid, Pillar, Template, ThemeId } from '../types/grid'
import { LIFE_OS, SEED_FOCUS, TEMPLATES } from '../data/templates'

/* ───────────────────────── constants & ids ───────────────────────── */

const STORAGE_KEY = 'mandala.v1.grids'
const ACTIVE_KEY = 'mandala.v1.activeId'
const SEEDED_KEY = 'mandala.v1.seeded'

/** Maps a 3×3 position (0..8, skipping the center 4) to a pillar / habit index (0..7). */
export const POS_TO_IDX = [0, 1, 2, 3, -1, 4, 5, 6, 7] as const
/** Inverse of POS_TO_IDX: pillar / habit index (0..7) → 3×3 position. */
export const IDX_TO_POS = [0, 1, 2, 3, 5, 6, 7, 8] as const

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

export function buildGridFromTemplate(template: Template, mode: GridMode, theme: ThemeId, title?: string): MandalaGrid {
  const now = Date.now()
  const pillars =
    mode === 'full'
      ? template.pillars.map((p) => makePillar(p.title, p.habits))
      : template.mini.map((m) => makePillar(m))
  return {
    id: uid(),
    title: title?.trim() || template.gridTitle,
    mode,
    centerGoal: template.centerGoal,
    pillars,
    theme,
    createdAt: now,
    updatedAt: now,
  }
}

function buildSeedGrid(): MandalaGrid {
  const g = buildGridFromTemplate(LIFE_OS, 'full', 'obsidian', 'My Best Year Yet — 2027')
  for (const [p, h] of SEED_FOCUS) g.pillars[p].habits[h].isFocus = true
  return g
}

/** Defensive normaliser so imported / legacy data always has 8 pillars × 8 habits. */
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
        return { id: str(h.id) || uid(), text: str(h.text), isFocus: !!h.isFocus }
      }),
    }
  })
  const theme: ThemeId = r.theme === 'paper' || r.theme === 'mono' ? r.theme : 'obsidian'
  return {
    id: str(r.id) || uid(),
    title: str(r.title) || 'Untitled Mandala',
    mode: r.mode === 'mini' ? 'mini' : 'full',
    centerGoal: str(r.centerGoal),
    pillars,
    theme,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  }
}

/* ───────────────────────── pure grid helpers ───────────────────────── */

export const fullKey = (block: number, cell: number) => `f-${block}-${cell}`
export const miniKey = (cell: number) => `m-${cell}`

/** Resolves the 9 cells of a 3×3 block in a Full (9×9) grid. Block 4 is the center block. */
export function getBlockCells(grid: MandalaGrid, block: number): CellRef[] {
  return Array.from({ length: 9 }, (_, cell): CellRef => {
    const key = fullKey(block, cell)
    if (block === 4) {
      if (cell === 4)
        return { key, block, cell, kind: 'center', pillarIndex: -1, habitIndex: -1, text: grid.centerGoal, isFocus: false, focusable: false }
      const p = POS_TO_IDX[cell]
      return { key, block, cell, kind: 'pillar', pillarIndex: p, habitIndex: -1, text: grid.pillars[p].title, isFocus: false, focusable: false }
    }
    const p = POS_TO_IDX[block]
    const pillar = grid.pillars[p]
    if (cell === 4)
      return { key, block, cell, kind: 'pillar', pillarIndex: p, habitIndex: -1, text: pillar.title, isFocus: false, focusable: false }
    const h = POS_TO_IDX[cell]
    const habit = pillar.habits[h]
    return { key, block, cell, kind: 'habit', pillarIndex: p, habitIndex: h, text: habit.text, isFocus: habit.isFocus, focusable: true }
  })
}

/** Resolves the 9 cells of a Mini (3×3) grid: center goal + 8 habits (stored as pillar titles). */
export function getMiniCells(grid: MandalaGrid): CellRef[] {
  return Array.from({ length: 9 }, (_, cell): CellRef => {
    const key = miniKey(cell)
    if (cell === 4)
      return { key, block: -1, cell, kind: 'center', pillarIndex: -1, habitIndex: -1, text: grid.centerGoal, isFocus: false, focusable: false }
    const p = POS_TO_IDX[cell]
    const pillar = grid.pillars[p]
    return { key, block: -1, cell, kind: 'habit', pillarIndex: p, habitIndex: -1, text: pillar.title, isFocus: pillar.isFocus, focusable: true }
  })
}

export function cellFromKey(grid: MandalaGrid, key: string | null): CellRef | null {
  if (!key) return null
  const parts = key.split('-')
  if (parts[0] === 'm') return getMiniCells(grid)[Number(parts[1])] ?? null
  if (parts[0] === 'f') return getBlockCells(grid, Number(parts[1]))[Number(parts[2])] ?? null
  return null
}

/** Ordered list of editable keys for Tab navigation in the current view. */
export function orderedKeys(grid: MandalaGrid, view: 'focus' | 'full', block: number): string[] {
  if (grid.mode === 'mini') return [4, 0, 1, 2, 3, 5, 6, 7, 8].map(miniKey)
  const reading = [4, 0, 1, 2, 3, 5, 6, 7, 8] // center cell first, then reading order
  if (view === 'focus') return reading.map((c) => fullKey(block, c))
  return [4, 0, 1, 2, 3, 5, 6, 7, 8].flatMap((b) => reading.map((c) => fullKey(b, c)))
}

/** Number of filled cells (0..9) inside a block — drives Mini-Map progress dots. */
export function blockFilled(grid: MandalaGrid, block: number): boolean[] {
  return getBlockCells(grid, block).map((c) => c.text.trim().length > 0)
}

export function focusCount(grid: MandalaGrid): number {
  if (grid.mode === 'mini') return grid.pillars.filter((p) => p.isFocus).length
  return grid.pillars.reduce((n, p) => n + p.habits.filter((h) => h.isFocus).length, 0)
}

export function filledCount(grid: MandalaGrid): { filled: number; total: number } {
  if (grid.mode === 'mini') {
    const filled = (grid.centerGoal.trim() ? 1 : 0) + grid.pillars.filter((p) => p.title.trim()).length
    return { filled, total: 9 }
  }
  const habits = grid.pillars.reduce((n, p) => n + p.habits.filter((h) => h.text.trim()).length, 0)
  return { filled: habits, total: 64 }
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
    /* corrupted storage → reseed */
  }
  const seed = buildSeedGrid()
  return { grids: [seed], activeId: seed.id }
}

export interface AIFillPayload {
  centerGoal?: string
  pillars: { title: string; habits: string[] }[]
}

/* ───────────────────────── the hook ───────────────────────── */

export function useMandalaStore() {
  const [state, setState] = useState(loadInitial)
  const { grids, activeId } = state
  const active = useMemo(() => grids.find((g) => g.id === activeId) ?? grids[0], [grids, activeId])
  const firstWrite = useRef(true)

  // Persist on every change (every keystroke / toggle).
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

  /** Immutable update of the active grid. */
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

  // Pillar titles are a single source of truth, so the center block and outer block centers stay in live sync.
  const setPillarTitle = useCallback(
    (p: number, text: string) => patchActive((g) => updatePillar(g, p, (pl) => ({ ...pl, title: text }))),
    [patchActive],
  )

  const setHabitText = useCallback(
    (p: number, h: number, text: string) =>
      patchActive((g) =>
        updatePillar(g, p, (pl) => ({ ...pl, habits: pl.habits.map((hb, j) => (j === h ? { ...hb, text } : hb)) })),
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
      if (!ref.focusable) return
      patchActive((g) =>
        updatePillar(g, ref.pillarIndex, (pl) =>
          ref.habitIndex === -1
            ? { ...pl, isFocus: !pl.isFocus }
            : { ...pl, habits: pl.habits.map((hb, j) => (j === ref.habitIndex ? { ...hb, isFocus: !hb.isFocus } : hb)) },
        ),
      )
    },
    [patchActive],
  )

  const setTheme = useCallback((theme: ThemeId) => patchActive((g) => ({ ...g, theme })), [patchActive])

  /** Mini → Full: the 8 mini habits become the 8 pillars, keeping all text. */
  const promoteToFull = useCallback(() => patchActive((g) => ({ ...g, mode: 'full' })), [patchActive])

  const applyAIFill = useCallback(
    (data: AIFillPayload, opts: { promote: boolean }) =>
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
          pillars,
          mode: opts.promote ? 'full' : g.mode,
        }
      }),
    [patchActive],
  )

  /* ── grid management ── */

  const selectGrid = useCallback((id: string) => setState((s) => ({ ...s, activeId: id })), [])

  const createGrid = useCallback((templateId: string, mode: GridMode, title?: string) => {
    const tpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[TEMPLATES.length - 1]
    setState((s) => {
      const theme = s.grids.find((g) => g.id === s.activeId)?.theme ?? 'obsidian'
      const grid = buildGridFromTemplate(tpl, mode, theme, title)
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
        const fresh = buildGridFromTemplate(TEMPLATES[TEMPLATES.length - 1], 'full', 'obsidian')
        return { grids: [fresh], activeId: fresh.id }
      }
      return { grids: remaining, activeId: s.activeId === id ? remaining[0].id : s.activeId }
    })
  }, [])

  const exportBackup = useCallback(() => {
    const payload = { app: 'mandala-chart', version: 1, exportedAt: new Date().toISOString(), grids }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mandala-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [grids])

  /** Imports a backup ({grids: [...]}), an array of grids, or a single grid. Returns how many were added. */
  const importBackup = useCallback((text: string): number => {
    const parsed = JSON.parse(text)
    const list: unknown[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.grids) ? parsed.grids : [parsed]
    const incoming = list.map(normalizeGrid).filter(Boolean) as MandalaGrid[]
    if (!incoming.length) throw new Error('No grids found in file')
    setState((s) => {
      const ids = new Set(s.grids.map((g) => g.id))
      const fresh = incoming.map((g) => (ids.has(g.id) ? { ...g, id: uid() } : g))
      return { grids: [...fresh, ...s.grids], activeId: fresh[0].id }
    })
    return incoming.length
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
    importBackup,
    setCellText,
    toggleCellFocus,
    setTheme,
    promoteToFull,
    applyAIFill,
  }
}

export type MandalaStore = ReturnType<typeof useMandalaStore>
