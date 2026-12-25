import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, LayoutGrid, Plus } from 'lucide-react'
import type { GridMode } from '../types/grid'
import { TEMPLATES } from '../data/templates'
import { ModalShell } from './ModalShell'

interface Props {
  open: boolean
  onClose: () => void
  onCreate: (templateId: string, mode: GridMode, title?: string) => void
}

function ModeGlyph({ mode, active }: { mode: GridMode; active: boolean }) {
  const n = mode === 'mini' ? 3 : 9
  return (
    <span
      className="grid aspect-square w-12 shrink-0 gap-[1.5px] overflow-hidden rounded-md bg-line p-[1.5px]"
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
      aria-hidden
    >
      {Array.from({ length: n * n }, (_, i) => {
        const center = mode === 'mini' ? i === 4 : i === 40
        const pillar =
          mode === 'full' && ((Math.floor(i / 9) % 3 === 1 && i % 3 === 1) || [30, 31, 32, 39, 41, 48, 49, 50].includes(i))
        return (
          <span
            key={i}
            className={center ? 'bg-accent' : pillar ? (active ? 'bg-accent/40' : 'bg-block/50') : 'bg-cell'}
          />
        )
      })}
    </span>
  )
}

export function TemplateModal({ open, onClose, onCreate }: Props) {
  const [mode, setMode] = useState<GridMode>('full')
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id)
  const [title, setTitle] = useState('')

  const tpl = TEMPLATES.find((t) => t.id === templateId)!

  const handleClose = () => {
    setTitle('')
    onClose()
  }

  const create = () => {
    onCreate(templateId, mode, title)
    setTitle('')
    onClose()
  }

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      id="template-modal"
      icon={<Plus className="h-4 w-4" />}
      title="New Mandala"
      subtitle="Pick a size, choose a starter blueprint, and refine it into your own."
      maxWidth="max-w-3xl"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          <button type="button" id="create-grid-btn" className="btn btn-accent px-4" onClick={create}>
            <LayoutGrid className="h-4 w-4" />
            Create {mode === 'mini' ? 'Mini 3×3' : 'Full 9×9'}
          </button>
        </>
      }
    >
      <p className="label-xs mb-2.5">Size</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {(
          [
            { id: 'mini', name: 'Mini · 3×3', desc: '1 goal + 8 habits. Perfect for a 30-day sprint. Expand to 9×9 anytime.' },
            { id: 'full', name: 'Full · 9×9', desc: '1 goal, 8 pillars, 64 habits — the complete Harada Method chart.' },
          ] as const
        ).map((m) => {
          const active = mode === m.id
          return (
            <button
              key={m.id}
              type="button"
              id={`mode-${m.id}`}
              onClick={() => setMode(m.id)}
              className={`flex items-center gap-3.5 rounded-xl border p-3.5 text-left transition-all ${
                active ? 'border-accent/60 bg-accent/[0.07]' : 'border-line bg-cell hover:border-block/60'
              }`}
            >
              <ModeGlyph mode={m.id} active={active} />
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-[14px] font-bold text-ink">
                  {m.name}
                  {active && <Check className="h-3.5 w-3.5 text-accent" />}
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{m.desc}</span>
              </span>
            </button>
          )
        })}
      </div>

      <p className="label-xs mb-2.5 mt-6">Starter blueprint</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {TEMPLATES.map((t) => {
          const active = t.id === templateId
          const items = mode === 'mini' ? t.mini : t.pillars.map((p) => p.title)
          return (
            <motion.button
              key={t.id}
              type="button"
              id={`template-${t.id}`}
              whileTap={{ scale: 0.985 }}
              onClick={() => setTemplateId(t.id)}
              onDoubleClick={() => {
                setTemplateId(t.id)
                onCreate(t.id, mode, title)
                onClose()
              }}
              className={`group relative flex flex-col rounded-xl border p-4 text-left transition-all ${
                active ? 'border-accent/60 bg-accent/[0.07]' : 'border-line bg-cell hover:border-block/60'
              } ${t.id === 'blank' ? 'sm:col-span-2' : ''}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-bold tracking-[-0.01em] text-ink">{t.name}</span>
                <span
                  className={`grid h-5 w-5 place-items-center rounded-full border transition ${
                    active ? 'border-accent bg-accent text-on-accent' : 'border-line'
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
              </span>
              <span className="mt-1 text-[12.5px] leading-snug text-muted">{t.tagline}</span>
              {t.id !== 'blank' && (
                <span className="mt-3 flex flex-wrap gap-1">
                  {items.slice(0, 8).map((p) => (
                    <span key={p} className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-muted">
                      {p}
                    </span>
                  ))}
                </span>
              )}
            </motion.button>
          )
        })}
      </div>

      <label className="mt-6 block">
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
