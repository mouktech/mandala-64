import { useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Monitor,
  Printer,
  RefreshCw,
  Smartphone,
  Star,
} from 'lucide-react'
import { THEME_OPTIONS, type ExportFormat, type MandalaGrid, type ThemeId } from '../types/grid'
import { CURATED_QUOTES, type EmptySlotFill } from '../data/quotes'
import { focusCount } from '../hooks/useMandalaStore'
import { EXPORT_SPECS, exportDesktopWallpaper, exportPhoneWallpaper, printA4Pdf } from '../utils/exportCanvas'
import { ExportCanvasFrame, OffscreenFrame, PrintFrame, type ExportOptions, type PhoneLayout } from './ExportCanvasFrame'
import { ModalShell } from './ModalShell'

interface Props {
  open: boolean
  onClose: () => void
  grid: MandalaGrid
}

const FORMATS: { id: ExportFormat; label: string; short: string; icon: typeof Smartphone }[] = [
  { id: 'phone', label: 'Phone Lock Screen', short: 'Phone 9:16', icon: Smartphone },
  { id: 'desktop', label: 'Desktop Wallpaper', short: 'Desktop 16:9', icon: Monitor },
  { id: 'pdf', label: 'Printable A4 PDF', short: 'A4 PDF', icon: FileText },
]

const PHONE_LAYOUTS: { id: PhoneLayout; label: string }[] = [
  { id: 'focus', label: 'Focus Only' },
  { id: 'pillar', label: 'Single Pillar' },
  { id: 'full', label: 'Full Grid' },
]

const EMPTY_FILL_MODES: { id: EmptySlotFill; label: string }[] = [
  { id: 'quote', label: 'Quote' },
  { id: 'note', label: 'Personal Note' },
  { id: 'pattern', label: 'Clean Pattern' },
]

const defaultYear = () => {
  const d = new Date()
  return String(d.getMonth() >= 9 ? d.getFullYear() + 1 : d.getFullYear())
}

function Toggle({
  id,
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  id: string
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
  disabled?: boolean
}) {
  return (
    <label htmlFor={id} className={`flex cursor-pointer items-center justify-between gap-3 py-2 ${disabled ? 'pointer-events-none opacity-40' : ''}`}>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink">{label}</span>
        {hint && <span className="block text-[11.5px] leading-snug text-muted">{hint}</span>}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 shrink-0 rounded-full border transition-colors ${checked ? 'border-accent bg-accent' : 'border-line bg-cell'}`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 34 }}
          className={`absolute top-[3px] h-4 w-4 rounded-full shadow ${checked ? 'right-[3px] bg-on-accent' : 'left-[3px] bg-block'}`}
        />
      </button>
    </label>
  )
}

export function ExportStudioModal({ open, onClose, grid }: Props) {
  const starredCount = focusCount(grid)
  const [prevOpen, setPrevOpen] = useState(open)
  const [format, setFormat] = useState<ExportFormat>('phone')
  const [phoneLayout, setPhoneLayout] = useState<PhoneLayout>(() => (starredCount > 0 ? 'focus' : 'full'))
  const [selectedPillarIndex, setSelectedPillarIndex] = useState(0)
  const [theme, setTheme] = useState<ThemeId>(grid.theme)
  const [keepHighlights, setKeepHighlights] = useState(true)
  const [dimOthers, setDimOthers] = useState(false)
  const [showSubtitle, setShowSubtitle] = useState(true)
  const [subtitle, setSubtitle] = useState(defaultYear())
  const [emptySlotFill, setEmptySlotFill] = useState<EmptySlotFill>('quote')
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [customNote, setCustomNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const exportRef = useRef<HTMLDivElement>(null)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setTheme(format === 'pdf' && grid.theme === 'obsidian' ? 'paper' : grid.theme)
      setPhoneLayout(starredCount > 0 ? 'focus' : 'full')
      setSelectedPillarIndex((idx) => (idx < grid.activePillarCount ? idx : 0))
      setDone(null)
      setError(null)
    }
  }

  const safePillarIndex = Math.max(0, Math.min(grid.activePillarCount - 1, selectedPillarIndex))

  const pickFormat = (f: ExportFormat) => {
    setFormat(f)
    setDone(null)
    if (f === 'pdf' && theme === 'obsidian') setTheme('paper')
  }

  const opts: ExportOptions = {
    theme,
    keepHighlights,
    dimOthers,
    subtitle: showSubtitle && subtitle.trim() ? subtitle.trim() : null,
    emptySlotFill,
    quoteIndex,
    customNote,
    phoneLayout,
    selectedPillarIndex: safePillarIndex,
  }
  const spec = EXPORT_SPECS[format]
  const usesGridLayout = format !== 'phone' || phoneLayout === 'full'
  const hasUnusedSlots = usesGridLayout && grid.activePillarCount < 8

  /* ── scaled live preview ── */
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 240, h: 280 })
  useLayoutEffect(() => {
    if (!open) return
    const el = boxRef.current
    if (!el) return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setBox({ w: rect.width, h: rect.height })
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [open])
  const pad = 16
  const scale = Math.max(0.05, Math.min((box.w - pad) / spec.width, (box.h - pad) / spec.height))

  const run = async () => {
    setError(null)
    setDone(null)
    if (format === 'pdf') {
      printA4Pdf(grid.title)
      return
    }
    const node = exportRef.current
    if (!node) return
    setBusy(true)
    try {
      if (format === 'phone') {
        const suffix =
          phoneLayout === 'focus'
            ? 'focus'
            : phoneLayout === 'pillar'
              ? grid.pillars[safePillarIndex]?.title.trim() || `pillar-${safePillarIndex + 1}`
              : undefined
        await exportPhoneWallpaper(node, grid.title, suffix)
      } else {
        await exportDesktopWallpaper(node, grid.title)
      }
      setDone(`${spec.width} × ${spec.height} PNG saved`)
    } catch {
      setError('Export failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        id="export-studio"
        icon={<ImageIcon className="h-4 w-4" />}
        title="Export Studio"
        subtitle="Clean, dedicated renders — never a screenshot of the editor."
        maxWidth="max-w-5xl"
        footer={
          <>
            <AnimatePresence mode="wait">
              {(done || error) && (
                <motion.span
                  key={done ?? error}
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className={`mr-auto flex items-center gap-1.5 text-[12.5px] font-semibold ${error ? 'text-accent' : 'text-ink'}`}
                >
                  {done && <Check className="h-4 w-4 text-accent" />}
                  {done ?? error}
                </motion.span>
              )}
            </AnimatePresence>
            <span className="mr-auto hidden text-[12px] text-muted sm:inline">{!done && !error ? spec.detail : ''}</span>
            <button type="button" id="export-run-btn" className="btn btn-accent px-4" onClick={run} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : format === 'pdf' ? <Printer className="h-4 w-4" /> : <Download className="h-4 w-4" />}
              {busy ? 'Rendering…' : format === 'pdf' ? 'Print / Save as PDF' : 'Download PNG'}
            </button>
          </>
        }
      >
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_310px] lg:gap-6">
          {/* Preview */}
          <div className="order-2 min-w-0 lg:order-1">
            <div
              ref={boxRef}
              className="relative flex h-[min(320px,42dvh)] w-full max-w-full items-center justify-center overflow-hidden rounded-xl border border-line bg-surface p-2 sm:h-[min(440px,56dvh)]"
            >
              <div
                className="max-h-full max-w-full overflow-hidden rounded-[6px] shadow-[0_20px_50px_-20px_rgb(0_0_0/0.55),0_0_0_1px_rgb(var(--line))]"
                style={{ width: spec.width * scale, height: spec.height * scale }}
              >
                <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: spec.width, height: spec.height }}>
                  <ExportCanvasFrame grid={grid} format={format} {...opts} />
                </div>
              </div>
            </div>
            <p className="mt-2 text-center text-[11.5px] text-muted">
              {format === 'phone' &&
                (phoneLayout === 'full'
                  ? 'Top 26% is kept clear so your lock-screen clock never covers the grid.'
                  : 'Top 30% is kept clear for your lock-screen clock & date, with large glanceable typography below.')}
              {format === 'desktop' && 'Centered with generous negative space for desktop icons.'}
              {format === 'pdf' && 'In the print dialog choose “Save as PDF”, A4, and enable “Background graphics”.'}
            </p>
          </div>

          {/* Controls */}
          <div className="order-1 min-w-0 space-y-4 lg:order-2">
            <div>
              <p className="label-xs mb-2">Format</p>
              <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-1" role="tablist">
                {FORMATS.map((f) => {
                  const active = f.id === format
                  const Icon = f.icon
                  return (
                    <button
                      key={f.id}
                      id={`format-${f.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => pickFormat(f.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-all lg:flex-row lg:gap-3 lg:px-3 lg:text-left ${
                        active ? 'border-accent/60 bg-accent/[0.08] text-ink' : 'border-line bg-cell text-muted hover:border-block/60 hover:text-ink'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : ''}`} />
                      <span className="min-w-0">
                        <span className="block text-[12px] font-bold lg:text-[13px]">
                          <span className="lg:hidden">{f.short}</span>
                          <span className="hidden lg:inline">{f.label}</span>
                        </span>
                        <span className="hidden text-[11px] text-muted lg:block">{EXPORT_SPECS[f.id].detail}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Phone Lock Screen Layout selector */}
            {format === 'phone' && (
              <div className="rounded-xl border border-line bg-cell p-3">
                <p className="label-xs mb-2">Layout</p>
                <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Phone lock screen layout">
                  {PHONE_LAYOUTS.map((l) => {
                    const active = phoneLayout === l.id
                    return (
                      <button
                        key={l.id}
                        id={`phone-layout-${l.id}`}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setPhoneLayout(l.id)
                          setDone(null)
                        }}
                        className={`rounded-lg border px-1.5 py-1.5 text-[11.5px] font-semibold transition ${
                          active
                            ? 'border-accent/60 bg-accent/10 text-accent'
                            : 'border-line bg-surface/60 text-muted hover:border-block/60 hover:text-ink'
                        }`}
                      >
                        {l.label}
                      </button>
                    )
                  })}
                </div>

                {phoneLayout === 'focus' && starredCount === 0 && (
                  <p
                    id="focus-layout-empty-hint"
                    className="mt-2.5 flex items-start gap-2 rounded-lg border border-accent/30 bg-accent/[0.06] px-2.5 py-2 text-[11.5px] leading-snug text-muted"
                  >
                    <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>
                      No habits are starred yet. Close Export and click the <strong className="text-ink">star</strong> on your top habit tiles first.
                    </span>
                  </p>
                )}

                {phoneLayout === 'pillar' && (
                  <div className="mt-2.5">
                    <p className="mb-1.5 text-[11px] font-semibold text-muted">Choose Pillar</p>
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Choose pillar to export">
                      {grid.pillars.slice(0, grid.activePillarCount).map((pl, idx) => {
                        const active = safePillarIndex === idx
                        const label = pl.title.trim() || `Pillar ${idx + 1}`
                        return (
                          <button
                            key={pl.id}
                            id={`export-pillar-${idx}`}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setSelectedPillarIndex(idx)}
                            className={`max-w-full truncate rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition ${
                              active
                                ? 'border-accent/60 bg-accent/10 text-accent'
                                : 'border-line bg-surface/60 text-muted hover:border-block/60 hover:text-ink'
                            }`}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <p className="label-xs mb-2">Theme</p>
              <div className="grid grid-cols-3 gap-1.5">
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    id={`export-theme-${t.id}`}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`rounded-xl border p-2 text-left transition-all ${theme === t.id ? 'border-accent/60 bg-accent/[0.08]' : 'border-line bg-cell hover:border-block/60'}`}
                  >
                    <span className="flex h-7 overflow-hidden rounded-md border border-line">
                      <span className="flex-[3]" style={{ background: t.swatch[0] }} />
                      <span className="flex-1" style={{ background: t.swatch[1] }} />
                      <span className="flex-1" style={{ background: t.swatch[2] }} />
                    </span>
                    <span className="mt-1.5 block truncate text-[11.5px] font-semibold text-ink">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Empty Slot Fill (Quote / Personal Note / Pattern) */}
            {hasUnusedSlots && (
              <div className="rounded-xl border border-line bg-cell p-3">
                <p className="label-xs mb-2">Empty Slot Fill</p>
                <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Empty slot fill">
                  {EMPTY_FILL_MODES.map((m) => {
                    const active = emptySlotFill === m.id
                    return (
                      <button
                        key={m.id}
                        id={`export-fill-${m.id}`}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setEmptySlotFill(m.id)}
                        className={`rounded-lg border px-2 py-1.5 text-[11.5px] font-semibold transition ${
                          active
                            ? 'border-accent/60 bg-accent/10 text-accent'
                            : 'border-line bg-surface/60 text-muted hover:border-block/60 hover:text-ink'
                        }`}
                      >
                        {m.label}
                      </button>
                    )
                  })}
                </div>

                {emptySlotFill === 'quote' && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-line bg-surface/60 p-2.5">
                    <p className="min-w-0 flex-1 font-display text-[14.5px] italic leading-snug text-ink">
                      “{CURATED_QUOTES[quoteIndex % CURATED_QUOTES.length]}”
                    </p>
                    <button
                      type="button"
                      id="export-next-quote"
                      onClick={() => setQuoteIndex((i) => (i + 1) % CURATED_QUOTES.length)}
                      title="Next quote"
                      aria-label="Next quote"
                      className="btn btn-outline h-7 shrink-0 gap-1 px-2 text-[11px]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      {quoteIndex + 1}/{CURATED_QUOTES.length}
                    </button>
                  </div>
                )}

                {emptySlotFill === 'note' && (
                  <textarea
                    id="export-custom-note"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    rows={2}
                    maxLength={120}
                    placeholder="Write a personal mantra or reflection…"
                    className="field mt-2.5 resize-none py-2 text-[12.5px]"
                  />
                )}
              </div>
            )}

            <div className="divide-y divide-line rounded-xl border border-line bg-cell px-3.5">
              {!(format === 'phone' && phoneLayout === 'focus') && (
                <>
                  <Toggle id="export-keep-focus" checked={keepHighlights} onChange={setKeepHighlights} label="Keep Focus Highlights" hint="Starred habits keep their accent glow" />
                  <Toggle id="export-dim" checked={dimOthers} onChange={setDimOthers} label="Dim other habits" hint="Fade non-focus habits to 30%" disabled={!keepHighlights} />
                </>
              )}
              <div className="py-2">
                <Toggle id="export-subtitle" checked={showSubtitle} onChange={setShowSubtitle} label="Subtitle / year label" />
                <AnimatePresence initial={false}>
                  {showSubtitle && (
                    <motion.input
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      id="export-subtitle-text"
                      value={subtitle}
                      maxLength={48}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="field mb-1 mt-1 py-2"
                      placeholder="e.g. 2027 · One step a day"
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </ModalShell>

      {open && format !== 'pdf' && <OffscreenFrame ref={exportRef} grid={grid} format={format} {...opts} />}
      {open && <PrintFrame grid={grid} {...opts} />}
    </>
  )
}
