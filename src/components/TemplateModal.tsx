import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, LayoutGrid, Minus, Plus, SlidersHorizontal, Sparkles } from 'lucide-react'
import { detectPresetId, SIZE_PRESETS, type SizePresetId } from '../types/grid'
import { BLANK_TEMPLATE, EXAMPLE_TEMPLATES, getTemplateNativeSize, TEMPLATES } from '../data/templates'
import { ModalShell } from './ModalShell'

interface Props {
  open: boolean
  onClose: () => void
  currentPillars?: number
  currentHabits?: number
  onCreate: (templateId: string, pillars: number, habits: number, title?: string) => void
}

function SizeGlyph({ pillars, active }: { pillars: number; active: boolean }) {
  const cols = pillars <= 3 ? 2 : 3
  const count = pillars <= 3 ? 4 : pillars <= 6 ? 6 : 9
  return (
    <span
      className="grid h-9 w-9 shrink-0 gap-[2px] overflow-hidden rounded-md bg-line p-[2px]"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
      aria-hidden
    >
      {Array.from({ length: count }, (_, i) => {
        const isCenter = count === 9 ? i === 4 : i === 0
        return (
          <span
            key={i}
            className={isCenter ? 'bg-accent' : active ? 'bg-accent/35' : 'bg-cell'}
          />
        )
      })}
    </span>
  )
}

export function TemplateModal({ open, onClose, currentPillars = 3, currentHabits = 3, onCreate }: Props) {
  const [prevOpen, setPrevOpen] = useState(open)
  const [pillars, setPillars] = useState(currentPillars)
  const [habits, setHabits] = useState(currentHabits)
  const [showCustom, setShowCustom] = useState(false)
  const [templateId, setTemplateId] = useState(BLANK_TEMPLATE.id)
  const [title, setTitle] = useState('')

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setTitle('')
      setTemplateId(BLANK_TEMPLATE.id)
      setPillars(currentPillars)
      setHabits(currentHabits)
      setShowCustom(false)
    }
  }

  const tpl = TEMPLATES.find((t) => t.id === templateId) ?? BLANK_TEMPLATE
  const nativeSize = getTemplateNativeSize(tpl)
  const effectivePillars = tpl.isExample ? Math.max(pillars, nativeSize.pillars) : pillars
  const effectiveHabits = tpl.isExample ? Math.max(habits, nativeSize.habits) : habits
  const activePreset: SizePresetId = showCustom ? 'custom' : detectPresetId(effectivePillars, effectiveHabits)
  const totalHabits = effectivePillars * effectiveHabits

  const pickPreset = (p: number, h: number) => {
    setPillars(p)
    setHabits(h)
    setShowCustom(false)
    if (tpl.isExample && (p < nativeSize.pillars || h < nativeSize.habits)) {
      setTemplateId(BLANK_TEMPLATE.id)
    }
  }

  const pickTemplate = (id: string) => {
    setTemplateId(id)
    const chosen = TEMPLATES.find((t) => t.id === id)
    if (chosen?.isExample) {
      const native = getTemplateNativeSize(chosen)
      setPillars(native.pillars)
      setHabits(native.habits)
      setShowCustom(false)
    }
  }

  const create = () => {
    onCreate(templateId, effectivePillars, effectiveHabits, title)
    onClose()
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      id="template-modal"
      icon={<Plus className="h-4 w-4" />}
      title="New Mandala"
      subtitle="Start small with 3 pillars or go full Harada 8×8. You can resize anytime without losing text."
      maxWidth="max-w-3xl"
      footer={
        <>
          <span className="mr-auto text-[12px] font-semibold tabular-nums text-muted">
            {effectivePillars} pillars × {effectiveHabits} habits = {totalHabits} habits
          </span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" id="create-grid-btn" className="btn btn-accent px-4" onClick={create}>
            <LayoutGrid className="h-4 w-4" />
            {tpl.isExample
              ? `Load Example (${effectivePillars}×${effectiveHabits})`
              : `Create ${effectivePillars}×${effectiveHabits} Grid`}
          </button>
        </>
      }
    >
      {/* ── 1. Grid Size Presets + Custom ── */}
      <div className="flex items-center justify-between gap-2">
        <p className="label-xs">Grid Size</p>
        <button
          type="button"
          id="mode-custom"
          onClick={() => setShowCustom((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition ${
            activePreset === 'custom'
              ? 'border-accent/60 bg-accent/10 text-accent'
              : 'border-line bg-cell text-muted hover:border-block/60 hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="h-3 w-3" />
          Custom
        </button>
      </div>

      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        {SIZE_PRESETS.map((preset) => {
          const active = !showCustom && preset.pillars === pillars && preset.habits === habits
          return (
            <button
              key={preset.id}
              type="button"
              id={`preset-${preset.id}`}
              onClick={() => pickPreset(preset.pillars, preset.habits)}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                active ? 'border-accent/60 bg-accent/[0.08]' : 'border-line bg-cell hover:border-block/60'
              }`}
            >
              <SizeGlyph pillars={preset.pillars} active={active} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[13.5px] font-bold text-ink">
                  {preset.name}
                  <span className="rounded bg-surface px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-muted">
                    {preset.total} habits
                  </span>
                  {active && <Check className="ml-auto h-3.5 w-3.5 text-accent" />}
                </span>
                <span className="mt-0.5 block text-[12px] text-muted">{preset.desc}</span>
              </span>
            </button>
          )
        })}
      </div>

      {showCustom && (
        <div className="mt-3 grid gap-3 rounded-xl border border-line bg-surface/60 p-3.5 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12.5px] font-semibold">
              <span className="text-muted">Pillars</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease pillars"
                  onClick={() => setPillars((n) => Math.max(2, n - 1))}
                  className="grid h-6 w-6 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center tabular-nums text-ink">{pillars}</span>
                <button
                  type="button"
                  aria-label="Increase pillars"
                  onClick={() => setPillars((n) => Math.min(8, n + 1))}
                  className="grid h-6 w-6 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={2}
              max={8}
              value={pillars}
              onChange={(e) => setPillars(Number(e.target.value))}
              className="w-full accent-[rgb(var(--accent))]"
              aria-label="Number of pillars"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12.5px] font-semibold">
              <span className="text-muted">Habits per pillar</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease habits per pillar"
                  onClick={() => setHabits((n) => Math.max(2, n - 1))}
                  className="grid h-6 w-6 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center tabular-nums text-ink">{habits}</span>
                <button
                  type="button"
                  aria-label="Increase habits per pillar"
                  onClick={() => setHabits((n) => Math.min(8, n + 1))}
                  className="grid h-6 w-6 place-items-center rounded-md border border-line bg-cell text-ink hover:border-block"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={2}
              max={8}
              value={habits}
              onChange={(e) => setHabits(Number(e.target.value))}
              className="w-full accent-[rgb(var(--accent))]"
              aria-label="Habits per pillar"
            />
          </div>
        </div>
      )}

      {/* ── 2. Start Blank (Default) ── */}
      <p className="label-xs mb-2.5 mt-6">Starting Canvas</p>
      <motion.button
        type="button"
        id="template-blank"
        whileTap={{ scale: 0.99 }}
        onClick={() => pickTemplate(BLANK_TEMPLATE.id)}
        className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
          templateId === BLANK_TEMPLATE.id ? 'border-accent/60 bg-accent/[0.08]' : 'border-line bg-cell hover:border-block/60'
        }`}
      >
        <div>
          <span className="text-[14.5px] font-bold text-ink">{BLANK_TEMPLATE.name}</span>
          <span className="mt-0.5 block text-[12.5px] text-muted">{BLANK_TEMPLATE.tagline}</span>
        </div>
        <span
          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
            templateId === BLANK_TEMPLATE.id ? 'border-accent bg-accent text-on-accent' : 'border-line'
          }`}
        >
          {templateId === BLANK_TEMPLATE.id && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </motion.button>

      {/* ── 3. Load Example (Optional) ── */}
      <div className="mb-2.5 mt-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-accent" />
          <p className="label-xs">Load Example (Optional)</p>
        </div>
        <span className="text-[11px] text-muted">Auto-sizes to full example</span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {EXAMPLE_TEMPLATES.map((t) => {
          const active = t.id === templateId
          const native = getTemplateNativeSize(t)
          return (
            <motion.button
              key={t.id}
              type="button"
              id={`template-${t.id}`}
              whileTap={{ scale: 0.985 }}
              onClick={() => pickTemplate(t.id)}
              onDoubleClick={() => {
                onCreate(t.id, native.pillars, native.habits, title)
                onClose()
              }}
              className={`group relative flex flex-col rounded-xl border p-3.5 text-left transition-all ${
                active ? 'border-accent/60 bg-accent/[0.08]' : 'border-line bg-cell hover:border-block/60'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-[14px] font-bold tracking-[-0.01em] text-ink">{t.name}</span>
                  <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-muted">
                    {native.pillars}×{native.habits}
                  </span>
                </span>
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                    active ? 'border-accent bg-accent text-on-accent' : 'border-line'
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
              </span>
              <span className="mt-1 text-[12px] leading-snug text-muted">{t.tagline}</span>
              <span className="mt-2.5 flex flex-wrap gap-1">
                {t.pillars.slice(0, native.pillars).map((p) => (
                  <span key={p.title} className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10.5px] font-semibold text-muted">
                    {p.title}
                  </span>
                ))}
              </span>
            </motion.button>
          )
        })}
      </div>

      <label className="mt-5 block">
        <span className="label-xs">Grid name (optional)</span>
        <input
          id="new-grid-title"
          className="field mt-2"
          placeholder={tpl.gridTitle}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && create()}
        />
      </label>
    </ModalShell>
  )
}
