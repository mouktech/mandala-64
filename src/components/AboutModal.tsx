import { useState } from 'react'
import { Check, Copy, HardDrive, Info, Lock, Mail } from 'lucide-react'
import { ModalShell } from './ModalShell'

const CONTACT_EMAIL = 'moukthik.sakha@gmail.com'
const MAILTO_HREF = `mailto:${CONTACT_EMAIL}?subject=Mandala%2064%20Feedback`

interface Props {
  open: boolean
  onClose: () => void
  onOpenBackup: () => void
  onToast?: (msg: string) => void
}

const STEPS = [
  {
    title: 'Set your Center Goal',
    detail: 'Write one clear ambition in the center square (e.g., “My Best Year Yet — 2027” or a 90-day sprint).',
  },
  {
    title: 'Pick your size',
    detail: 'Start small with 3–4 pillars, or expand up to the classic 8×8 Harada chart anytime without losing text.',
  },
  {
    title: 'Highlight Focus Habits',
    detail: 'Star any habit directly on its tile to spotlight the 3–6 highest-leverage habits that matter most right now.',
  },
  {
    title: 'Export & live with it',
    detail: 'Download a 9:16 phone lock screen, 16:9 desktop wallpaper, or print a crisp A4 sheet to keep it visible.',
  },
]

export function AboutModal({ open, onClose, onOpenBackup, onToast }: Props) {
  const [copied, setCopied] = useState(false)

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
      id="about-modal"
      icon={<Info className="h-4 w-4" />}
      title="About Mandala 64"
      subtitle="Turn one ambitious goal into small, controllable daily habits."
      maxWidth="max-w-xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted">
            <span>Built by mouktech</span>
            <span aria-hidden className="text-muted/40">·</span>
            <span id="about-version" className="font-mono text-[11px] text-muted/75">
              v{__APP_VERSION__} ({__BUILD_INFO__})
            </span>
          </div>
          <button type="button" className="btn btn-accent h-8 px-3.5 text-[12.5px]" onClick={onClose}>
            Got it
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <section>
          <p className="label-xs mb-1.5">What is this?</p>
          <p className="text-[13.5px] leading-relaxed text-ink">
            Inspired by the Japanese <strong>Mandala Chart (Harada Method)</strong>, Mandala 64 breaks a single big goal
            into supporting pillars and concrete, repeatable daily habits—turning ambition into a calm visual action plan.
          </p>
        </section>

        <section>
          <p className="label-xs mb-2">How to use it</p>
          <ol className="space-y-2">
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                className="flex items-start gap-3 rounded-xl border border-line bg-cell px-3.5 py-2.5"
              >
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">
                  {i + 1}
                </span>
                <div className="min-w-0 text-[13px] leading-snug">
                  <span className="font-bold text-ink">{step.title}</span>
                  <span className="mt-0.5 block text-muted">{step.detail}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface/70 px-3.5 py-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p className="text-[12.5px] leading-relaxed text-muted">
              <strong className="font-semibold text-ink">100% local-first.</strong> Everything saves directly on your
              device—no account, no cloud tracking, no sign-up.
            </p>
          </div>
          <button
            type="button"
            id="about-backup-btn"
            onClick={onOpenBackup}
            className="btn btn-outline h-8 shrink-0 px-3 text-[12px]"
          >
            <HardDrive className="h-3.5 w-3.5 text-accent" />
            Backup / Restore
          </button>
        </section>

        {/* Quiet email contact right above the "Built by mouktech" footer */}
        <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-cell px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="label-xs">Feedback & ideas</p>
            <p className="mt-0.5 select-all truncate font-mono text-[12.5px] font-semibold text-ink">{CONTACT_EMAIL}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              id="about-copy-email-btn"
              onClick={copyEmail}
              className={`btn h-8 px-2.5 text-[12px] ${copied ? 'btn-on border' : 'btn-outline'}`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <a href={MAILTO_HREF} className="btn btn-outline h-8 px-2.5 text-[12px]">
              <Mail className="h-3.5 w-3.5 text-accent" />
              Email
            </a>
          </div>
        </section>
      </div>
    </ModalShell>
  )
}
