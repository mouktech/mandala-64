export type GridMode = 'mini' | 'full'
export type ThemeId = 'obsidian' | 'paper' | 'mono'
export type ExportFormat = 'phone' | 'desktop' | 'pdf'
export type ViewMode = 'focus' | 'full'
export type SizePresetId = 'lite' | 'balanced' | 'focused' | 'classic' | 'custom'

export interface Habit {
  id: string
  text: string
  isFocus: boolean
}

export interface Pillar {
  id: string
  title: string
  /** Legacy Mini-mode flag preserved for backward compatibility. */
  isFocus: boolean
  habits: Habit[] // always stored as length 8 so resizing never loses data
}

export interface MandalaGrid {
  id: string
  title: string
  /** Number of visible/active pillars (1..8). Legacy grids default to 8. */
  activePillarCount: number
  /** Number of visible/active habits per pillar (2..8). Legacy grids default to 8. */
  habitsPerPillar: number
  centerGoal: string
  pillars: Pillar[] // always length 8
  theme: ThemeId
  createdAt: number
  updatedAt: number
}

export type CellKind = 'center' | 'pillar' | 'habit'

/** A resolved, renderable cell in the Center Hub or any Pillar block. */
export interface CellRef {
  key: string
  block: number // 4 = center hub; 0,1,2,3,5,6,7,8 = pillar blocks
  cell: number // 4 = block anchor; 0,1,2,3,5,6,7,8 = surrounding slots
  kind: CellKind
  pillarIndex: number // -1 for center goal
  habitIndex: number // -1 unless kind === 'habit'
  text: string
  placeholder: string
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
  isExample?: boolean
  defaultPillars?: number
  defaultHabits?: number
  pillars: TemplatePillar[]
}

export interface SizePreset {
  id: Exclude<SizePresetId, 'custom'>
  name: string
  pillars: number
  habits: number
  total: number
  desc: string
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'lite', name: 'Lite', pillars: 3, habits: 3, total: 9, desc: '3 pillars × 3 habits' },
  { id: 'balanced', name: 'Balanced', pillars: 4, habits: 4, total: 16, desc: '4 pillars × 4 habits' },
  { id: 'focused', name: 'Focused', pillars: 6, habits: 4, total: 24, desc: '6 pillars × 4 habits' },
  { id: 'classic', name: 'Classic Harada', pillars: 8, habits: 8, total: 64, desc: '8 pillars × 8 habits' },
]

export function detectPresetId(pillars: number, habits: number): SizePresetId {
  const hit = SIZE_PRESETS.find((p) => p.pillars === pillars && p.habits === habits)
  return hit ? hit.id : 'custom'
}

export const THEME_OPTIONS: { id: ThemeId; label: string; swatch: [string, string, string] }[] = [
  { id: 'obsidian', label: 'Obsidian', swatch: ['#09090B', '#3F3F46', '#EF4444'] },
  { id: 'paper', label: 'Warm Paper', swatch: ['#FAF7F2', '#D6CFC4', '#C2410C'] },
  { id: 'mono', label: 'Minimal Mono', swatch: ['#FFFFFF', '#CBD5E1', '#09090B'] },
]
