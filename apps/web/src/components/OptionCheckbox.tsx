import { useEffect, useId, useRef, useState } from 'react'

/**
 * A small checkbox with a "?" that says in a few words what it does (3.110). With a mouse the hint shows while over the
 * option; on a phone or with the keyboard, the "?" opens and closes it. A tap elsewhere or Escape closes it too.
 */
function OptionCheckbox({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    document.addEventListener('pointerdown', (e) => !ref.current?.contains(e.target as Node) && setOpen(false), controller)
    document.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false), controller)
    return () => controller.abort()
  }, [open])

  return (
    <span
      ref={ref}
      className="relative flex items-center gap-1.5 text-xs text-muted"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
    >
      <label className="flex cursor-pointer items-center gap-1.5">
        <input type="checkbox" checked={checked} onChange={onChange} aria-describedby={id} />
        {label}
      </label>
      {/* The mouse already opened it by getting here, so its click must not close it. */}
      <button
        type="button"
        aria-label={`About "${label}"`}
        aria-expanded={open}
        onClick={(e) => setOpen((v) => (e.nativeEvent as PointerEvent).pointerType === 'mouse' || !v)}
        className="relative flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-current text-[10px] leading-none before:absolute before:-inset-2"
      >
        ?
      </button>
      <span
        id={id}
        role="tooltip"
        hidden={!open}
        className="pointer-events-none absolute top-full left-0 z-40 mt-1.5 w-max max-w-52 rounded-lg border border-border bg-background px-2.5 py-1.5 text-foreground shadow-lg"
      >
        {hint}
      </span>
    </span>
  )
}

export default OptionCheckbox
