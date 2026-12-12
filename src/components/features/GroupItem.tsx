'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Edit, Trash2, Plus, GripVertical } from 'lucide-react'
import { SiteGrid } from './SiteGrid'
import { SiteEditDialog } from './SiteEditDialog'
import { GroupEditDialog } from './GroupEditDialog'
import { ConfirmDialog } from './ConfirmDialog'
import { useAuthStore } from '@/stores/auth'
import { useSitesStore } from '@/stores/sites'
import { api } from '@/lib/api'
import type { Group, Site } from '@/types'

export function GroupItem({ group, sites }: { group: Group; sites: Site[] }) {
  const { isLoggedIn, token } = useAuthStore()
  const { updateGroup, removeGroup, reorderSites, removeSite } = useSitesStore()
  const [showEdit, setShowEdit] = useState(false)
  const [showAddSite, setShowAddSite] = useState(false)
  const [removal, setRemoval] = useState<Site | 'group' | null>(null)
  const [error, setError] = useState('')
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: group.id,
    disabled: isLoggedIn ? undefined : true,
  })
  const groupSites = sites.filter(site => site.groupId === group.id && site.enabled)

  async function editGroup(name: string) {
    if (!token) throw new Error('Sign-in required')
    await api.admin.updateGroup(token, group.id, name)
    updateGroup(group.id, { name })
  }

  async function deleteItem() {
    if (!token || !removal) throw new Error('No active deletion')
    setError('')
    if (removal === 'group') {
      await api.admin.deleteGroup(token, group.id)
      removeGroup(group.id)
    } else {
      await api.admin.deleteSite(token, removal.id)
      removeSite(removal.id)
      setRemoval(null)
    }
  }

  async function sortSites(orders: { id: string; order: number }[]) {
    if (!token) return
    setError('')
    try {
      await api.admin.reorderSites(token, orders)
      reorderSites(orders)
    } catch {
      setError('网站顺序未能保存，请重试。')
    }
  }

  return (
    <section ref={setNodeRef} className="site-group" data-dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }} aria-label={group.name}>
      <div className="group-head">
        {isLoggedIn ? (
          <button {...attributes} {...listeners} className="drag-grip" aria-label={`拖动分组 ${group.name}`}>
            <GripVertical size={20} />
          </button>
        ) : <span className="index" aria-hidden="true" />}
        <h2>{group.name}</h2>
        <span className="group-count">{groupSites.length}</span>
        {isLoggedIn && (
          <div className="edit-actions">
            <button onClick={() => setShowAddSite(true)} title="添加网站" aria-label="添加网站">
              <Plus /><span>添加网站</span>
            </button>
            <button onClick={() => setShowEdit(true)} title="编辑分组" aria-label="编辑分组"><Edit /></button>
            <button className="remove" onClick={() => setRemoval('group')} title="删除分组" aria-label="删除分组"><Trash2 /></button>
          </div>
        )}
      </div>
      {error && <p role="alert" className="mb-3 text-[var(--color-error)]">{error}</p>}
      {groupSites.length > 0 ? (
        <SiteGrid sites={groupSites} onReorder={sortSites}
          onDeleteSite={setRemoval} />
      ) : (
        <p className="empty-group">暂无网站</p>
      )}
      {showEdit && <GroupEditDialog open onClose={() => setShowEdit(false)} group={group} onSave={editGroup} />}
      {showAddSite && <SiteEditDialog open onClose={() => setShowAddSite(false)} site={null} groupId={group.id} />}
      {removal && (
        <ConfirmDialog title={removal === 'group' ? '删除分组' : '删除网站'} confirmText="确认删除"
          failureText="删除未完成，请刷新确认状态后重试。" onCancel={() => setRemoval(null)} onConfirm={deleteItem}>
          {removal === 'group'
            ? `将删除「${group.name}」和该分组中的所有网站。此操作无法撤销。`
            : `将从「${group.name}」中删除「${removal.title}」。此操作无法撤销。`}
        </ConfirmDialog>
      )}
    </section>
  )
}
