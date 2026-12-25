import { AnimatePresence, motion } from 'framer-motion'
import { Lightbulb } from 'lucide-react'

interface Props {
  context: string
  suggestions: string[]
  onPick: (text: string) => void
  floating?: boolean
}

/** One-tap habit chips. Chips use onMouseDown.preventDefault so the tile keeps keyboard focus. */
export function HabitSuggestionsBar({ context, suggestions, onPick, floating = false }: Props) {
  const visible = suggestions.length > 0
  const bar = (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="suggestions"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18 }}
          className={floating ? 'panel pointer-events-auto w-[min(760px,calc(100vw-32px))] px-3 py-2.5' : 'w-full'}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="mb-1.5 flex items-center gap-1.5 px-0.5">
            <Lightbulb className="h-3.5 w-3.5 text-accent" />
            <span className="label-xs truncate">
              Ideas for <span className="text-ink">{context}</span>
            </span>
          </div>
          <div className="no-scrollbar -mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5 lg:flex-wrap">
            {suggestions.map((s, i) => (
              <motion.button
                key={s}
                type="button"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.03 }}
                whileTap={{ scale: 0.94 }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(s)}
                className="shrink-0 rounded-full border border-line bg-cell px-3 py-1.5 text-[12.5px] font-semibold text-ink transition-colors hover:border-accent/60 hover:bg-accent/10 hover:text-accent"
              >
                {s}
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
  if (!floating) return bar
  return <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">{bar}</div>
}
