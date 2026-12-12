'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { GroupItem } from './GroupItem'
import { GroupEditDialog } from './GroupEditDialog'
import { SortableList } from './SortableList'
import { Button } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'
import { useSitesStore } from '@/stores/sites'
import { api } from '@/lib/api'

export function GroupList() {
  const { isLoggedIn, token } = useAuthStore()
  const { groups, sites, addGroup, reorderGroups } = useSitesStore()
  const [showAddGroup, setShowAddGroup] = useState(false)
  const [error, setError] = useState('')

  async function sortGroups(orders: { id: string; order: number }[]) {
    if (!token) return
    setError('')
    try {
      await api.admin.reorderGroups(token, orders)
      reorderGroups(orders)
    } catch {
      setError('分组顺序未能保存，请重试。')
    }
  }

  const create = (first: boolean) => !isLoggedIn ? null : (
    <Button variant={first ? 'primary' : 'secondary'} onClick={() => setShowAddGroup(true)}>
      <Plus size={18} />{first ? '创建第一个分组' : '添加分组'}
    </Button>
  )

  return (
    <>
      {isLoggedIn && error && <p className="mb-3 text-[var(--color-error)]" role="alert">{error}</p>}
      {!groups.length ? (
        <div className="panel-status">
          <p className="text-[var(--color-text-muted)]">
            {isLoggedIn ? '还没有分组' : '暂无分组，管理员登录后可添加网站。'}
          </p>
          {create(true)}
        </div>
      ) : isLoggedIn ? (
        <>
          <SortableList items={groups} layout="groups" onReorder={sortGroups}>
            {group => <GroupItem key={group.id} group={group} sites={sites} />}
          </SortableList>
          <div className="mt-6">{create(false)}</div>
        </>
      ) : (
        <div className="group-list">
          {groups.map(group => <GroupItem key={group.id} group={group} sites={sites} />)}
        </div>
      )}
      {showAddGroup && token && (
        <GroupEditDialog open onClose={() => setShowAddGroup(false)}
          onSave={async name => addGroup(await api.admin.createGroup(token, name))} />
      )}
    </>
  )
}
