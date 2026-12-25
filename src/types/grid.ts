export type GridMode = 'mini' | 'full'
export type ThemeId = 'obsidian' | 'paper' | 'mono'
export type ExportFormat = 'phone' | 'desktop' | 'pdf'
export type ViewMode = 'focus' | 'full'

export interface Habit {
  id: string
  text: string
  isFocus: boolean
}

export interface Pillar {
  id: string
  title: string
  /** Used by Mini (3×3) mode, where the 8 pillars act as the 8 habits. */
  isFocus: boolean
  habits: Habit[] // always length 8
}

export interface MandalaGrid {
  id: string
  title: string
  mode: GridMode
  centerGoal: string
  pillars: Pillar[] // always length 8
  theme: ThemeId
  createdAt: number
  updatedAt: number
}

export type CellKind = 'center' | 'pillar' | 'habit'

/** A resolved, renderable cell in any 3×3 block. */
export interface CellRef {
  key: string
  block: number // 0..8 (4 = center block); -1 for mini grids
  cell: number // 0..8 (4 = center cell)
  kind: CellKind
  pillarIndex: number // -1 for center
  habitIndex: number // -1 unless kind === 'habit'
  text: string
  isFocus: boolean
  focusable: boolean
}

export interface TemplatePillar {
  title: string
  habits: string[]
}

export interface Template {
  id: string
  name: string
  tagline: string
  gridTitle: string
  centerGoal: string
  /** 8 habit-style phrases used when the template is started in Mini (3×3) mode. */
  mini: string[]
  pillars: TemplatePillar[]
}

export const THEME_OPTIONS: { id: ThemeId; label: string; swatch: [string, string, string] }[] = [
  { id: 'obsidian', label: 'Obsidian', swatch: ['#09090B', '#3F3F46', '#EF4444'] },
  { id: 'paper', label: 'Warm Paper', swatch: ['#FAF7F2', '#D6CFC4', '#C2410C'] },
  { id: 'mono', label: 'Minimal Mono', swatch: ['#FFFFFF', '#CBD5E1', '#09090B'] },
]
