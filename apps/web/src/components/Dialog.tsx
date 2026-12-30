import { useEffect, useRef, type ReactNode } from 'react'
import { useDragToDismiss } from '../hooks/useDragToDismiss'
import { useTouchScrollLock } from '../hooks/useTouchScrollLock'

// Shared modal: blurred backdrop, rounded card, fade/scale-in (see index.css; reduced-motion safe).
// Closes on Escape and on a backdrop click. Focus moves into the dialog on open unless a child
// already took it (e.g. an autoFocus input). `sheet`: on a phone it sits at the bottom edge, full width,
// and dragging it down with a finger closes it (3.95).
function Dialog({
  label,
  onClose,
  children,
  className = 'w-80',
  sheet = false,
}: {
  label: string
  onClose: () => void
  children: ReactNode
  className?: string
  sheet?: boolean
}) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useDragToDismiss(cardRef, sheet, onClose)
  useTouchScrollLock(backdropRef)

  useEffect(() => {
    const card = cardRef.current
    if (card && !card.contains(document.activeElement)) card.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      ref={backdropRef}
      className={`dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] backdrop-blur-sm ${sheet ? 'max-sm:items-end max-sm:p-0' : ''}`}
      onClick={onClose}
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className={`dialog-card max-h-[85vh] max-w-full overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-5 shadow-2xl outline-none ${className} ${
          sheet ? 'dialog-sheet max-sm:w-full max-sm:rounded-b-none max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]' : ''
        }`}
      >
        {children}
      </div>
    </div>
  )
}

export default Dialog
