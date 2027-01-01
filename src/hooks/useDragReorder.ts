import { useCallback, useEffect, useRef, useState } from 'react'

export type DragPayload =
  | { type: 'habit'; pillarIndex: number; habitIndex: number; label: string; isFocus: boolean }
  | { type: 'pillar'; pillarIndex: number; label: string }

export type DropHover =
  | { type: 'habit'; pillarIndex: number; habitIndex: number; occupied: boolean }
  | { type: 'pillar'; pillarIndex: number }
  | null

export interface ActiveDrag {
  payload: DragPayload
  x: number
  y: number
  hover: DropHover
}

interface Options {
  onDropHabit: (fromPillar: number, fromHabit: number, toPillar: number, toHabit: number) => void
  onDropPillar: (fromPillar: number, toPillar: number) => void
}

const DRAG_THRESHOLD_PX = 5

function hitTest(clientX: number, clientY: number, payload: DragPayload): DropHover {
  const el = document.elementFromPoint(clientX, clientY)
  if (!el) return null

  if (payload.type === 'habit') {
    const target = el.closest<HTMLElement>('[data-drop-habit]')
    if (!target) return null
    const raw = target.dataset.dropHabit
    if (!raw) return null
    const [pStr, hStr] = raw.split(':')
    const p = Number(pStr)
    const h = Number(hStr)
    if (!Number.isFinite(p) || !Number.isFinite(h)) return null
    if (p === payload.pillarIndex && h === payload.habitIndex) return null
    return {
      type: 'habit',
      pillarIndex: p,
      habitIndex: h,
      occupied: target.dataset.dropOccupied === '1',
    }
  }

  const target = el.closest<HTMLElement>('[data-drop-pillar]')
  if (!target) return null
  const p = Number(target.dataset.dropPillar)
  if (!Number.isFinite(p) || p === payload.pillarIndex) return null
  return { type: 'pillar', pillarIndex: p }
}

/**
 * Touch-safe, pointer-event drag-and-drop hook for habits (within & across pillars) and pillars.
 * - Uses dedicated handles with `touch-action: none` + passive:false touchmove lock so iOS Safari never scrolls during drag.
 * - Escape or dropping outside a valid target cancels cleanly with 0 history entries.
 */
export function useDragReorder({ onDropHabit, onDropPillar }: Options) {
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null)
  const dragRef = useRef<{
    payload: DragPayload
    pointerId: number
    startX: number
    startY: number
    started: boolean
    hover: DropHover
  } | null>(null)
  const callbacksRef = useRef({ onDropHabit, onDropPillar })

  useEffect(() => {
    callbacksRef.current = { onDropHabit, onDropPillar }
  }, [onDropHabit, onDropPillar])

  const cleanupListenersRef = useRef<(() => void) | null>(null)

  const cancelDrag = useCallback(() => {
    cleanupListenersRef.current?.()
    cleanupListenersRef.current = null
    dragRef.current = null
    setActiveDrag(null)
  }, [])

  useEffect(() => () => cancelDrag(), [cancelDrag])

  const startDrag = useCallback(
    (payload: DragPayload, e: React.PointerEvent, onTap?: () => void) => {
      // Only start on primary button for mouse; touch/pen have button 0 or -1.
      if (e.pointerType === 'mouse' && e.button !== 0) return
      e.stopPropagation()
      e.preventDefault()

      cancelDrag()

      dragRef.current = {
        payload,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        started: false,
        hover: null,
      }

      const onPointerMove = (ev: PointerEvent) => {
        const cur = dragRef.current
        if (!cur || ev.pointerId !== cur.pointerId) return
        const dx = ev.clientX - cur.startX
        const dy = ev.clientY - cur.startY
        if (!cur.started && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
        cur.started = true
        const hover = hitTest(ev.clientX, ev.clientY, cur.payload)
        cur.hover = hover
        setActiveDrag({
          payload: cur.payload,
          x: ev.clientX,
          y: ev.clientY,
          hover,
        })
      }

      const onTouchMove = (ev: TouchEvent) => {
        // Prevent iOS Safari / Android scroll while holding a drag handle.
        if (dragRef.current) ev.preventDefault()
      }

      const onPointerUp = (ev: PointerEvent) => {
        const cur = dragRef.current
        if (!cur || ev.pointerId !== cur.pointerId) return
        const { payload: p, started, hover } = cur
        cancelDrag()
        if (!started) {
          onTap?.()
          return
        }
        if (!hover) return
        if (p.type === 'habit' && hover.type === 'habit') {
          callbacksRef.current.onDropHabit(p.pillarIndex, p.habitIndex, hover.pillarIndex, hover.habitIndex)
        } else if (p.type === 'pillar' && hover.type === 'pillar') {
          callbacksRef.current.onDropPillar(p.pillarIndex, hover.pillarIndex)
        }
      }

      const onPointerCancel = () => {
        cancelDrag()
      }

      const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          ev.preventDefault()
          ev.stopPropagation()
          cancelDrag()
        }
      }

      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('touchmove', onTouchMove, { passive: false })
      window.addEventListener('pointerup', onPointerUp)
      window.addEventListener('pointercancel', onPointerCancel)
      window.addEventListener('keydown', onKeyDown, true)

      cleanupListenersRef.current = () => {
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('touchmove', onTouchMove)
        window.removeEventListener('pointerup', onPointerUp)
        window.removeEventListener('pointercancel', onPointerCancel)
        window.removeEventListener('keydown', onKeyDown, true)
      }
    },
    [cancelDrag],
  )

  return { activeDrag, startDrag, cancelDrag }
}
