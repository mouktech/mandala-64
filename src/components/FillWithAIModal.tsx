import { useMemo, useState } from 'react'
import { Check, ClipboardPaste, Copy, ExternalLink, Sparkles, TriangleAlert, Wand2 } from 'lucide-react'
import type { MandalaGrid } from '../types/grid'
import type { AIFillPayload } from '../hooks/useMandalaStore'
import { ModalShell } from './ModalShell'

interface Props {
  open: boolean
  onClose: () => void
  grid: MandalaGrid
  onApply: (payload: AIFillPayload, opts: { promote: boolean }) => void
}

function buildPrompt(grid: MandalaGrid): string {
  const goal = grid.centerGoal.trim()
  const isMini = grid.mode === 'mini'
  const filled = grid.pillars
    .map((p, i) => ({ i, title: p.title.trim(), habits: isMini ? [] : p.habits.map((h) => h.text.trim()).filter(Boolean) }))
    .filter((p) => p.title || p.habits.length)

  const lines: string[] = [
    'You are an expert coach in the Japanese Harada Method and Mandala Chart (Mandalart) planning.',
    '',
    goal ? `My central goal: "${goal}"` : 'My central goal: (not decided yet — propose an inspiring, specific goal for 2027 and put it in "centerGoal").',
  ]
  if (filled.length) {
    lines.push('', 'Pillars I already have — keep these titles exactly, in these slots, and keep any habits listed:')
    for (const p of filled) {
      lines.push(`${p.i + 1}. ${p.title || '(empty — you choose)'}${p.habits.length ? ` — habits: ${p.habits.join('; ')}` : ''}`)
    }
  }
  lines.push(
    '',
    'Build a complete Mandala Chart: exactly 8 pillars that together achieve the goal, each with exactly 8 habits (64 total).',
    '',
    'Rules:',
    '- Each habit is short and actionable: max 3–4 words, start with a verb or a number, concrete and measurable where possible (e.g. "Lights out 10:30pm", "Walk 10k steps").',
    '- Pillar titles are 1–2 words.',
    '- No duplicates, numbering, emojis, or explanations.',
    '- Respond with ONLY valid JSON — no markdown, no commentary — in exactly this shape:',
    '',
    '{"centerGoal":"...","pillars":[{"title":"...","habits":["...","...","...","...","...","...","...","..."]}]}',
  )
  return lines.join('\n')
}

type ParseResult = { ok: true; data: AIFillPayload; habits: number } | { ok: false; error: string } | null

const clean = (v: unknown) =>
  (typeof v === 'string' ? v : v && typeof v === 'object' ? String((v as Record<string, unknown>).text ?? (v as Record<string, unknown>).habit ?? (v as Record<string, unknown>).title ?? '') : '')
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
  if (start === -1 || end <= start) return { ok: false, error: 'No JSON object found. Paste the full response, including the { … } braces.' }
  body = body.slice(start, end + 1)

  let data: unknown
  try {
    data = JSON.parse(body)
  } catch {
    try {
      // Tolerate smart quotes and trailing commas that some chat UIs introduce.
      data = JSON.parse(body.replace(/[\u201C\u201D]/g, '"').replace(/,\s*([}\]])/g, '$1'))
    } catch (e) {
      return { ok: false, error: `That isn't valid JSON yet (${(e as Error).message.slice(0, 80)}).` }
    }
  }

  const obj = (data ?? {}) as Record<string, unknown>
  let pillarsRaw: unknown = obj.pillars ?? obj.Pillars ?? obj.categories ?? obj.areas
  // Also accept { "Sleep": [...], "Movement": [...] }
  if (!Array.isArray(pillarsRaw)) {
    const entries = Object.entries(obj).filter(([, v]) => Array.isArray(v))
    pillarsRaw = entries.map(([title, habits]) => ({ title, habits }))
  }
  const pillars = (pillarsRaw as unknown[]).slice(0, 8).map((p) => {
    const po = (p ?? {}) as Record<string, unknown>
    const habitsRaw = (po.habits ?? po.Habits ?? po.actions ?? po.items ?? []) as unknown[]
    return {
      title: clean(po.title ?? po.name ?? po.pillar ?? ''),
      habits: (Array.isArray(habitsRaw) ? habitsRaw : []).slice(0, 8).map(clean),
    }
  })
  if (!pillars.length) return { ok: false, error: 'JSON parsed, but no "pillars" array was found.' }
  const habits = pillars.reduce((n, p) => n + p.habits.filter(Boolean).length, 0)
  const centerGoal = clean(obj.centerGoal ?? obj.goal ?? obj.center ?? '')
  return { ok: true, data: { centerGoal, pillars }, habits }
}

const AI_LINKS = [
  { name: 'Gemini', url: 'https://gemini.google.com/app' },
  { name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { name: 'Claude', url: 'https://claude.ai/new' },
]

export function FillWithAIModal({ open, onClose, grid, onApply }: Props) {
  const prompt = useMemo(() => buildPrompt(grid), [grid])
  const [copied, setCopied] = useState(false)
  const [pasted, setPasted] = useState('')
  const [promote, setPromote] = useState(true)
  const result = useMemo(() => parseAIResponse(pasted), [pasted])

  const handleClose = () => {
    setPasted('')
    setCopied(false)
    setPromote(true)
    onClose()
  }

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
    onApply(result.data, { promote: grid.mode === 'mini' ? promote : false })
    handleClose()
  }

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      id="ai-modal"
      icon={<Sparkles className="h-4 w-4" />}
      title="Fill with AI"
      subtitle="Free, private, zero API keys: copy the prompt into any AI chat, then paste its JSON back here."
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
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
        <div className="flex items-center gap-2.5">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-[12px] font-bold text-on-accent">1</span>
          <h3 className="text-[14px] font-bold text-ink">Copy this prompt</h3>
        </div>
        <div className="relative mt-3 overflow-hidden rounded-xl border border-line bg-cell">
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap px-4 py-3.5 font-mono text-[11.5px] leading-relaxed text-muted">{prompt}</pre>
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
          placeholder={'{"centerGoal":"…","pillars":[{"title":"Sleep","habits":["Lights out 10:30pm", …]}]}'}
          className="field mt-3 h-36 resize-y font-mono text-[12px] leading-relaxed"
          spellCheck={false}
        />
        <div className="mt-2.5 min-h-[22px]" aria-live="polite">
          {result?.ok && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                <Check className="h-4 w-4 text-accent" />
                Detected {result.data.pillars.length} pillars · {result.habits} habits
                {result.data.centerGoal ? <span className="truncate font-normal text-muted">· “{result.data.centerGoal}”</span> : null}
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
        {grid.mode === 'mini' && (
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-cell px-3.5 py-3 text-[13px]">
            <input type="checkbox" checked={promote} onChange={(e) => setPromote(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
            <span>
              <span className="font-semibold text-ink">Expand to 64 habits (9×9)</span>
              <span className="block text-[12px] text-muted">Otherwise only the 8 pillar titles fill your Mini grid.</span>
            </span>
          </label>
        )}
      </section>
    </ModalShell>
  )
}
