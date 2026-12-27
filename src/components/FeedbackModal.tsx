import { useState } from 'react'
import { Check, Copy, Mail, MessageSquare } from 'lucide-react'
import { ModalShell } from './ModalShell'

const CONTACT_EMAIL = 'moukthik.sakha@gmail.com'
const MAILTO_HREF = `mailto:${CONTACT_EMAIL}?subject=Mandala%2064%20Feedback`

interface Props {
  open: boolean
  onClose: () => void
  onToast?: (msg: string) => void
}

export function FeedbackModal({ open, onClose, onToast }: Props) {
  const [prevOpen, setPrevOpen] = useState(open)
  const [copied, setCopied] = useState(false)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) setCopied(false)
  }

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = CONTACT_EMAIL
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    onToast?.('Email copied to clipboard')
    setTimeout(() => setCopied(false), 2200)
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      id="feedback-modal"
      icon={<MessageSquare className="h-4 w-4" />}
      title="Feedback & Ideas"
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-[13.5px] leading-relaxed text-muted">
          Have an idea, spotted a bug, or just want to share how you&apos;re using it? Reach out anytime:
        </p>

        <div className="rounded-xl border border-line bg-cell px-4 py-3.5 text-center">
          <p className="select-all font-mono text-[14px] font-semibold tracking-tight text-ink">
            {CONTACT_EMAIL}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            id="feedback-copy-btn"
            onClick={copyEmail}
            className={`btn w-full ${copied ? 'btn-on border' : 'btn-outline'}`}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Email'}
          </button>

          <a
            id="feedback-mailto-btn"
            href={MAILTO_HREF}
            className="btn btn-accent w-full"
          >
            <Mail className="h-4 w-4" />
            Send Email
          </a>
        </div>
      </div>
    </ModalShell>
  )
}
