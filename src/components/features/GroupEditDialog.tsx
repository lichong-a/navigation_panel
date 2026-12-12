'use client'

import { useState } from 'react'
import { Dialog, Input, Button } from '@/components/ui'
import type { Group } from '@/types'

interface GroupEditDialogProps {
  open: boolean
  onClose: () => void
  group?: Group
  onSave: (name: string) => Promise<void>
}

export function GroupEditDialog({ open, onClose, group, onSave }: GroupEditDialogProps) {
  const [name, setName] = useState(group?.name ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving || !name.trim()) return
    setSaving(true)
    setError('')
    try {
      await onSave(name.trim())
      onClose()
    } catch {
      setError('分组未能保存，请确认登录状态后重试。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={group ? '编辑分组' : '创建分组'}
      dismissOnBackdrop={false} closeDisabled={saving}
      footer={
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>取消</Button>
          <Button type="submit" form="group-form" disabled={saving || !name.trim()}>
            {saving ? '保存中…' : group ? '保存' : '创建'}
          </Button>
        </div>
      }>
      <form id="group-form" onSubmit={handleSubmit} className="space-y-4">
        <Input label="分组名称" value={name} onChange={e => setName(e.target.value)}
          placeholder="输入分组名称" required />
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
      </form>
    </Dialog>
  )
}
