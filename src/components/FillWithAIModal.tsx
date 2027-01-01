import { useMemo, useState } from 'react'
import { Check, ClipboardPaste, Copy, ExternalLink, Sparkles, TriangleAlert, Wand2 } from 'lucide-react'
import type { MandalaGrid } from '../types/grid'
import { clampHabits, clampPillars, type AIFillPayload } from '../hooks/useMandalaStore'
import { ModalShell } from './ModalShell'

interface Props {
  open: boolean
  onClose: () => void
  grid: MandalaGrid
  onApply: (payload: AIFillPayload) => void
}

function hasAnyUserHabits(grid: MandalaGrid): boolean {
  for (let p = 0; p < grid.activePillarCount; p++) {
    for (let h = 0; h < grid.habitsPerPillar; h++) {
      if (grid.pillars[p].habits[h].text.trim()) return true
    }
  }
  return false
}

function buildDynamicPrompt(grid: MandalaGrid, includeExistingHabits: boolean): string {
  const P = grid.activePillarCount
  const H = grid.habitsPerPillar
  const total = P * H
  const goal = grid.centerGoal.trim()

  const activePillars = grid.pillars.slice(0, P).map((pl, idx) => ({
    idx,
    title: pl.title.trim(),
    habits: pl.habits
      .slice(0, H)
      .map((hb) => hb.text.trim())
      .filter(Boolean),
  }))

  const namedPillars = activePillars.filter((p) => p.title.length > 0)

  const lines: string[] = [
    'You are a concise planning assistant helping build a Mandala Chart (Harada Method).',
    '',
    `Central goal: "${goal || '[Insert your goal]'}"`,
    '',
  ]

  if (namedPillars.length === 0) {
    lines.push(`Pillars: Suggest ${P} pillars that fit this goal.`)
  } else {
    lines.push('Existing pillars (keep these titles in order and fill any remaining slots):')
    for (const p of activePillars) {
      if (!p.title && !(includeExistingHabits && p.habits.length)) continue
      const habitSuffix =
        includeExistingHabits && p.habits.length ? ` (keep existing habits: ${p.habits.join('; ')})` : ''
      lines.push(`${p.idx + 1}. ${p.title || '[Suggest pillar]'}${habitSuffix}`)
    }
  }

  lines.push(
    '',
    `Generate exactly ${P} pillars, each with exactly ${H} short, actionable habits (${total} habits total).`,
    '',
    'Rules:',
    '- Keep each habit max 3–4 words, starting with a verb or a number.',
    '- Keep pillar titles concise (1–2 words).',
    '- No duplicates, numbering, emojis, or extra commentary.',
    '- Respond with ONLY valid JSON in this exact structure:',
    '',
    '{"centerGoal":"...","pillars":[{"title":"...","habits":[...]}]}',
  )

  return lines.join('\n')
}

type ParseResult = { ok: true; data: AIFillPayload; totalHabits: number } | { ok: false; error: string } | null

const clean = (v: unknown) =>
  (typeof v === 'string'
    ? v
    : v && typeof v === 'object'
      ? String(
          (v as Record<string, unknown>).text ??
            (v as Record<string, unknown>).habit ??
            (v as Record<string, unknown>).title ??
            '',
        )
      : ''
  )
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
    .trim()
    .slice(0, 80)

function parseAIResponse(raw: string): ParseResult {
  const text = raw.trim()
  if (!text) return null
  let body = text
  const fence = body.match(/```(?:json|JSON|javascript)?\s*([\s\S]*?)```/)
  if (fence) body = fence[1]
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end <= start) {
    return { ok: false, error: 'No JSON object found. Paste the full response including { … }.' }
  }
  body = body.slice(start, end + 1)

  let data: unknown
  try {
    data = JSON.parse(body)
  } catch {
    try {
      data = JSON.parse(body.replace(/[\u201C\u201D]/g, '"').replace(/,\s*([}\]])/g, '$1'))
    } catch (e) {
      return { ok: false, error: `That isn't valid JSON yet (${(e as Error).message.slice(0, 80)}).` }
    }
  }

  const obj = (data ?? {}) as Record<string, unknown>
  let pillarsRaw: unknown = obj.pillars ?? obj.Pillars ?? obj.categories ?? obj.areas
  if (!Array.isArray(pillarsRaw)) {
    const entries = Object.entries(obj).filter(([, v]) => Array.isArray(v))
    pillarsRaw = entries.map(([title, habits]) => ({ title, habits }))
  }
  const pillars = (pillarsRaw as unknown[]).slice(0, 8).map((p) => {
    const po = (p ?? {}) as Record<string, unknown>
    const habitsRaw = (po.habits ?? po.Habits ?? po.actions ?? po.items ?? []) as unknown[]
    return {
      title: clean(po.title ?? po.name ?? po.pillar ?? ''),
      habits: (Array.isArray(habitsRaw) ? habitsRaw : []).slice(0, 8).map(clean).filter(Boolean),
    }
  })

  if (pillars.length < 1) {
    return { ok: false, error: 'JSON parsed, but no "pillars" array was found.' }
  }

  const detectedPillars = clampPillars(pillars.length)
  const maxHabits = Math.max(2, ...pillars.map((p) => p.habits.length))
  const detectedHabits = clampHabits(maxHabits)
  const totalHabits = pillars.reduce((n, p) => n + p.habits.length, 0)
  const centerGoal = clean(obj.centerGoal ?? obj.goal ?? obj.center ?? '')

  return {
    ok: true,
    data: { centerGoal, pillars, detectedPillars, detectedHabits },
    totalHabits,
  }
}

const AI_LINKS = [
  { name: 'Gemini', url: 'https://gemini.google.com/app' },
  { name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { name: 'Claude', url: 'https://claude.ai/new' },
]

export function FillWithAIModal({ open, onClose, grid, onApply }: Props) {
  const [prevOpen, setPrevOpen] = useState(open)
  const [includeHabits, setIncludeHabits] = useState(() => hasAnyUserHabits(grid))
  const [copied, setCopied] = useState(false)
  const [pasted, setPasted] = useState('')

  const userHasHabits = useMemo(() => hasAnyUserHabits(grid), [grid])

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setPasted('')
      setCopied(false)
      setIncludeHabits(hasAnyUserHabits(grid))
    }
  }

  const prompt = useMemo(() => buildDynamicPrompt(grid, includeHabits && userHasHabits), [grid, includeHabits, userHasHabits])
  const result = useMemo(() => parseAIResponse(pasted), [pasted])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = prompt
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  const pasteFromClipboard = async () => {
    try {
      setPasted(await navigator.clipboard.readText())
    } catch {
      /* permission denied — user can paste manually */
    }
  }

  const populate = () => {
    if (!result?.ok) return
    onApply(result.data)
    onClose()
  }

  const willResize =
    result?.ok &&
    (result.data.detectedPillars !== grid.activePillarCount || result.data.detectedHabits !== grid.habitsPerPillar)

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      id="ai-modal"
      icon={<Sparkles className="h-4 w-4" />}
      title="Fill with AI"
      subtitle={`Zero API keys: copy this ${grid.activePillarCount}×${grid.habitsPerPillar} prompt into any AI chat, then paste its JSON response back here.`}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" id="populate-grid-btn" className="btn btn-accent px-4" disabled={!result?.ok} onClick={populate}>
            <Wand2 className="h-4 w-4" />
            Populate Grid
          </button>
        </>
      }
    >
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-[12px] font-bold text-on-accent">1</span>
            <h3 className="text-[14px] font-bold text-ink">
              Copy prompt ({grid.activePillarCount} pillars × {grid.habitsPerPillar} habits)
            </h3>
          </div>
          <label
            className={`inline-flex items-center gap-2 text-[12px] font-semibold ${
              userHasHabits ? 'cursor-pointer text-ink' : 'cursor-not-allowed text-muted/60'
            }`}
          >
            <input
              id="ai-include-habits"
              type="checkbox"
              checked={includeHabits && userHasHabits}
              disabled={!userHasHabits}
              onChange={(e) => setIncludeHabits(e.target.checked)}
              className="h-3.5 w-3.5 accent-[rgb(var(--accent))]"
            />
            Include my existing habits
          </label>
        </div>

        <div className="relative mt-3 overflow-hidden rounded-xl border border-line bg-cell">
          <pre id="ai-prompt-preview" className="max-h-52 overflow-auto whitespace-pre-wrap px-4 py-3.5 font-mono text-[11.5px] leading-relaxed text-muted">
            {prompt}
          </pre>
          <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface/70 px-3 py-2.5">
            <button type="button" id="copy-prompt-btn" onClick={copy} className={`btn h-8 ${copied ? 'btn-on border' : 'btn-outline'}`}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy prompt'}
            </button>
            <span className="ml-auto hidden text-[11.5px] text-muted xs:inline">Open in</span>
            {AI_LINKS.map((l) => (
              <a key={l.name} href={l.url} target="_blank" rel="noreferrer" className="btn btn-ghost h-8 px-2 text-[12px]">
                {l.name}
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </div>
        <p id="ai-privacy-note" className="mt-2 text-[11.5px] leading-snug text-muted">
          Note: Pasting this prompt into ChatGPT, Claude, or Gemini sends your chart text to that service.
        </p>
      </section>

      <section className="mt-6">
        <div className="flex items-center gap-2.5">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-[12px] font-bold text-on-accent">2</span>
          <h3 className="text-[14px] font-bold text-ink">Paste the AI’s JSON response</h3>
          <button type="button" onClick={pasteFromClipboard} className="btn btn-ghost ml-auto h-8 px-2 text-[12px]">
            <ClipboardPaste className="h-3.5 w-3.5" />
            Paste
          </button>
        </div>
        <textarea
          id="ai-json-input"
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder={'{"centerGoal":"...","pillars":[{"title":"...","habits":["...","..."]}]}'}
          className="field mt-3 h-36 resize-y font-mono text-[12px] leading-relaxed"
          spellCheck={false}
        />
        <div className="mt-2.5 min-h-[22px]" aria-live="polite">
          {result?.ok && (
            <div className="space-y-2">
              <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                <Check className="h-4 w-4 text-accent" />
                Detected {result.data.detectedPillars} pillars · {result.data.detectedHabits} habits/pillar ({result.totalHabits} total)
                {willResize && (
                  <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[11px] font-bold text-accent">
                    Auto-resizes grid to {result.data.detectedPillars}×{result.data.detectedHabits}
                  </span>
                )}
              </p>
              <div className="flex flex-wrap gap-1">
                {result.data.pillars.map((p, i) => (
                  <span key={i} className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-muted">
                    {p.title || `Pillar ${i + 1}`}
                  </span>
                ))}
              </div>
            </div>
          )}
          {result && !result.ok && (
            <p className="flex items-start gap-1.5 text-[12.5px] text-accent">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {result.error}
            </p>
          )}
        </div>
      </section>
    </ModalShell>
  )
}
