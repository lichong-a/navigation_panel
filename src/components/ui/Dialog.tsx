'use client'

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './Button'

interface DialogProps {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
  action?: ReactNode
  dismissOnBackdrop?: boolean
  closeDisabled?: boolean
}

export function Dialog({
  open, onClose, title, description, children, footer, className, action,
  dismissOnBackdrop = true, closeDisabled = false,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    // Native modality handles the focus trap, including embedded pages.
    dialog.showModal()
    dialog.querySelector<HTMLInputElement>('input:not([type="file"]):not([disabled])')?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [open])

  if (!open) return null
  return (
    <dialog ref={ref} className={cn('ric-dialog w-full max-w-lg', className)}
      aria-labelledby={title ? id : undefined}
      onCancel={event => { event.preventDefault(); if (!closeDisabled) onClose() }}
      onPointerDown={event => {
        // Clicking the backdrop should not take the caret out of a protected form.
        if (!dismissOnBackdrop && event.target === event.currentTarget) event.preventDefault()
      }}
      onClick={event => {
        if (dismissOnBackdrop && !closeDisabled && event.target === event.currentTarget) onClose()
      }}>
      <div className="dialog-pane">
        <div className="dialog-bar">
          <div className="min-w-0 mr-auto">
            {title && <h2 id={id} title={title} className="text-lg font-semibold truncate">{title}</h2>}
            {description && <p className="mt-1 text-sm text-[var(--color-text-muted)]">{description}</p>}
          </div>
          {action}
          <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={closeDisabled}
            aria-label="关闭" className="p-2 shrink-0"><X size={20} /></Button>
        </div>
        <div className="dialog-content">{children}</div>
        {footer && <div className="dialog-footer">{footer}</div>}
      </div>
    </dialog>
  )
}
