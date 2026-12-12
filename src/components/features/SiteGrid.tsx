'use client'

import { SiteCard } from './SiteCard'
import { SortableList } from './SortableList'
import type { Site } from '@/types'
import { useAuthStore } from '@/stores/auth'

interface SiteGridProps {
  sites: Site[]
  onReorder: (orders: { id: string; order: number }[]) => Promise<void>
  onDeleteSite: (site: Site) => void
}

export function SiteGrid({ sites, onReorder, onDeleteSite }: SiteGridProps) {
  const isLoggedIn = useAuthStore(state => state.isLoggedIn)
  if (!isLoggedIn) {
    return (
      <div className="site-grid">
        {[...sites].sort((a, b) => a.order - b.order).map(site => <SiteCard key={site.id} site={site} />)}
      </div>
    )
  }
  return (
    <SortableList items={sites} layout="sites" onReorder={onReorder}>
      {site => <SiteCard key={site.id} site={site} onDelete={onDeleteSite} />}
    </SortableList>
  )
}
