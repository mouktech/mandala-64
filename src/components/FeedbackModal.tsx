import { useState } from 'react'
import { Check, Copy, ExternalLink, Loader2, MessageSquare, Send } from 'lucide-react'
import { ModalShell } from './ModalShell'

/**
 * Zero-backend submission endpoint.
 * Paste a Formspree (https://formspree.io/f/xxxxxx) or Web3Forms URL here to POST feedback directly.
 * When left empty, feedback is saved locally and offers instant Copy / GitHub Issue / X fallback actions.
 */
const FEEDBACK_ENDPOINT = ''
const FEEDBACK_STORAGE_KEY = 'mandala.v1.feedback'
const GITHUB_ISSUES_URL = 'https://github.com/mouktech/mandala-64/issues/new'
const X_DM_URL = 'https://x.com/intent/tweet'

type FeedbackType = 'Idea' | 'Bug' | 'Love it' | 'Question'

const TYPES: FeedbackType[] = ['Idea', 'Bug', 'Love it', 'Question']

interface Props {
  open: boolean
  onClose: () => void
  onToast?: (msg: string) => void
}

export function FeedbackModal({ open, onClose, onToast }: Props) {
  const [prevOpen, setPrevOpen] = useState(open)
  const [type, setType] = useState<FeedbackType>('Idea')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setSubmitted(false)
      setCopied(false)
      setError(null)
    }
  }

  const formattedFeedback = [
    `[Mandala 64 · ${type}]`,
    message.trim() || '(No additional details)',
    contact.trim() ? `Reply to: ${contact.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n\n')

  const saveLocally = () => {
    try {
      const existing = JSON.parse(localStorage.getItem(FEEDBACK_STORAGE_KEY) || '[]')
      const list = Array.isArray(existing) ? existing : []
      list.unshift({
        id: Date.now().toString(36),
        type,
        message: message.trim(),
        contact: contact.trim(),
        createdAt: new Date().toISOString(),
      })
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(list.slice(0, 25)))
    } catch {
      /* ignore storage errors */
    }
  }

  const copyFeedback = async () => {
    try {
      await navigator.clipboard.writeText(formattedFeedback)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = formattedFeedback
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    onToast?.('Feedback copied to clipboard')
    setTimeout(() => setCopied(false), 2200)
  }

  const githubIssueHref = `${GITHUB_ISSUES_URL}?title=${encodeURIComponent(
    `[${type}] Mandala 64 feedback`,
  )}&body=${encodeURIComponent(formattedFeedback)}`

  const xHref = `${X_DM_URL}?text=${encodeURIComponent(
    `Mandala 64 feedback (${type}): ${message.trim().slice(0, 200)}`,
  )}`

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!FEEDBACK_ENDPOINT) {
      saveLocally()
      setSubmitted(true)
      onToast?.('Feedback saved — thank you!')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(FEEDBACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          type,
          message: message.trim(),
          contact: contact.trim(),
          url: window.location.href,
          timestamp: new Date().toISOString(),
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      saveLocally()
      setSubmitted(true)
      onToast?.('Feedback sent — thank you!')
    } catch {
      saveLocally()
      setError('Could not reach the feedback endpoint. Your note was saved locally — use Copy or GitHub Issue below.')
      setSubmitted(true)
    } finally {
      setSubmitting(false)
    }
  }

  const resetAndClose = () => {
    setMessage('')
    setContact('')
    setType('Idea')
    setSubmitted(false)
    onClose()
  }

  return (
    <ModalShell
      open={open}
      onClose={resetAndClose}
      id="feedback-modal"
      icon={<MessageSquare className="h-4 w-4" />}
      title="Share Feedback"
      subtitle="Spotted a bug, have an idea, or want a feature? Every note helps shape Mandala 64."
      maxWidth="max-w-lg"
      footer={
        submitted ? (
          <button type="button" className="btn btn-accent px-4" onClick={resetAndClose}>
            Done
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={resetAndClose}>
              Cancel
            </button>
            <button
              type="submit"
              form="feedback-form"
              id="feedback-submit-btn"
              disabled={submitting}
              className="btn btn-accent px-4"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {FEEDBACK_ENDPOINT ? (submitting ? 'Sending…' : 'Send Feedback') : 'Save Feedback'}
            </button>
          </>
        )
      }
    >
      {submitted ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-accent/40 bg-accent/10 text-accent">
            <Check className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-[16px] font-bold text-ink">Thank you for the feedback!</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              {error
                ? error
                : FEEDBACK_ENDPOINT
                  ? 'Your note has been delivered. Appreciate you taking a moment to write.'
                  : 'Your note is saved locally. Copy it or open a pre-filled GitHub Issue / X post to send it straight to the maker:'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button type="button" id="feedback-copy-btn" onClick={copyFeedback} className={`btn ${copied ? 'btn-on border' : 'btn-outline'}`}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Feedback'}
            </button>
            <a href={githubIssueHref} target="_blank" rel="noreferrer" className="btn btn-outline">
              GitHub Issue
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a href={xHref} target="_blank" rel="noreferrer" className="btn btn-outline">
              Send via X
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <form id="feedback-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="label-xs mb-2">Type</p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Feedback type">
              {TYPES.map((t) => {
                const active = type === t
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setType(t)}
                    className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                      active
                        ? 'border-accent/60 bg-accent/10 text-accent'
                        : 'border-line bg-cell text-muted hover:border-block/60 hover:text-ink'
                    }`}
                  >
                    {t}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="block">
            <span className="label-xs">Message (optional)</span>
            <textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="What would make this better?"
              className="field mt-2 resize-y text-[13.5px]"
            />
          </label>

          <label className="block">
            <span className="label-xs">Contact handle (optional)</span>
            <input
              id="feedback-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={120}
              placeholder="@handle on X or email if you'd like a reply"
              className="field mt-2 text-[13.5px]"
            />
          </label>

          {!FEEDBACK_ENDPOINT && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface/60 px-3 py-2.5 text-[12px] text-muted">
              <span className="mr-auto">Direct share options:</span>
              <button type="button" onClick={copyFeedback} className="btn btn-ghost h-7 px-2 text-[12px]">
                {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Feedback'}
              </button>
              <a href={githubIssueHref} target="_blank" rel="noreferrer" className="btn btn-ghost h-7 px-2 text-[12px]">
                GitHub Issue
                <ExternalLink className="h-3 w-3" />
              </a>
              <a href={xHref} target="_blank" rel="noreferrer" className="btn btn-ghost h-7 px-2 text-[12px]">
                X
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </form>
      )}
    </ModalShell>
  )
}
