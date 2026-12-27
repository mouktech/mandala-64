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
  maxWidth?: 'max-w-md' | 'max-w-lg' | 'max-w-xl' | 'max-w-2xl' | 'max-w-3xl' | 'max-w-5xl' | string
  id?: string
}

const MAX_WIDTH_CSS: Record<string, string> = {
  'max-w-md': 'min(28rem, calc(100vw - 2rem))',
  'max-w-lg': 'min(32rem, calc(100vw - 2rem))',
  'max-w-xl': 'min(36rem, calc(100vw - 2rem))',
  'max-w-2xl': 'min(42rem, calc(100vw - 2rem))',
  'max-w-3xl': 'min(48rem, calc(100vw - 2rem))',
  'max-w-5xl': 'min(64rem, calc(100vw - 2rem))',
}

/** Shared modal primitive: padded centered/bottom sheet on mobile, centered dialog on desktop. */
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

  const resolvedMaxWidth = MAX_WIDTH_CSS[maxWidth] ?? 'calc(100vw - 2rem)'

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto p-4 sm:items-center sm:p-6"
          id={id}
        >
          <motion.div
            className="fixed inset-0 bg-black/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: resolvedMaxWidth }}
            className="panel relative mx-auto my-auto flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-2xl"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <header className="flex shrink-0 items-start gap-3 border-b border-line px-4 py-3.5 sm:px-6 sm:py-4">
              {icon && (
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-cell text-accent">
                  {icon}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[24px] leading-none tracking-[-0.01em] text-ink sm:text-[26px]">{title}</h2>
                {subtitle && <p className="mt-1.5 text-[12.5px] leading-snug text-muted sm:text-[13px]">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} className="btn btn-ghost -mr-1.5 h-9 w-9 shrink-0 px-0" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </header>
            <div
              className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5 ${
                footer ? '' : 'pb-[max(20px,env(safe-area-inset-bottom))]'
              }`}
            >
              {children}
            </div>
            {footer && (
              <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/60 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6 sm:py-3.5">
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
