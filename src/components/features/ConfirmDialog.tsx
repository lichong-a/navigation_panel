'use client'

import { useState, type ReactNode } from 'react'
import { Button, Dialog } from '@/components/ui'

interface ConfirmDialogProps {
  title: string
  children: ReactNode
  confirmText: string
  failureText: string
  onCancel: () => void
  onConfirm: () => Promise<void>
}

export function ConfirmDialog({ title, children, confirmText, failureText, onCancel, onConfirm }: ConfirmDialogProps) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function confirmAction() {
    if (pending) return
    setPending(true)
    setFailed(false)
    try {
      await onConfirm()
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return (
    <Dialog open title={title} onClose={onCancel} dismissOnBackdrop={false}
      closeDisabled={pending} className="max-w-md confirmation"
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={pending} onClick={onCancel}>取消</Button>
          <Button variant="danger" disabled={pending} onClick={confirmAction} className="confirm-action">
            {pending ? '正在处理…' : confirmText}
          </Button>
        </div>
      }>
      <p className="wrap-anywhere leading-relaxed">{children}</p>
      {failed && <p className="mt-3 text-sm text-[var(--color-error)]" role="alert">{failureText}</p>}
    </Dialog>
  )
}
