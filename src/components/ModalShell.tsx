import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  icon?: ReactNode
  children: ReactNode
  footer?: ReactNode
  maxWidth?: string
  id?: string
}

/** Shared modal primitive: bottom sheet on mobile, centered dialog on desktop. */
export function ModalShell({ open, onClose, title, subtitle, icon, children, footer, maxWidth = 'max-w-2xl', id }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" id={id}>
          <motion.div
            className="absolute inset-0 bg-black/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={`panel relative flex max-h-[92dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-b-none sm:rounded-2xl`}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <header className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
              {icon && (
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-cell text-accent">
                  {icon}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[26px] leading-none tracking-[-0.01em] text-ink">{title}</h2>
                {subtitle && <p className="mt-1.5 text-[13px] leading-snug text-muted">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} className="btn btn-ghost -mr-2 h-9 w-9 px-0" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer && (
              <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/60 px-5 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))] sm:px-6">
                {footer}
              </footer>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
