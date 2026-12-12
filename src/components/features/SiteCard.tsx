'use client'

import { useState, type PointerEvent } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowRight, ArrowUpRight, Edit, GripVertical, PanelsTopLeft, Trash2 } from 'lucide-react'
import { Icon } from '@/components/icons/Icon'
import { useSettingsStore } from '@/stores/settings'
import { useAuthStore } from '@/stores/auth'
import { getUrlByMode } from '@/lib/utils'
import { IframeModal } from '@/components/layout/IframeModal'
import { SiteEditDialog } from './SiteEditDialog'
import type { Site } from '@/types'

interface SiteCardProps {
  site: Site
  onDelete?: (site: Site) => void
}

// Only tilt the icon. The link and type stay still, including at the tile edges.
function tiltIcon(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const tile = event.currentTarget
  const bounds = tile.getBoundingClientRect()
  tile.style.setProperty('--tilt-x', (12 - (event.clientY - bounds.top)/bounds.height*24) + 'deg')
  tile.style.setProperty('--tilt-y', ((event.clientX - bounds.left)/bounds.width*28 - 14) + 'deg')
}

export function SiteCard({ site, onDelete }: SiteCardProps) {
  const networkMode = useSettingsStore(state => state.networkMode)
  const isLoggedIn = useAuthStore(state => state.isLoggedIn)
  const [showIframe, setShowIframe] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: site.id,
    disabled: isLoggedIn ? undefined : true,
  })
  const url = getUrlByMode(site, networkMode)
  const newTab = site.openMode === 'blank'
  const LinkIcon = newTab ? ArrowUpRight : ArrowRight
  const label = [site.title, site.description].filter(Boolean).join(' · ')

  const contents = (
    <>
      <span className="site-icon"><Icon icon={site.icon} size={32} /></span>
      <span className="site-copy">
        <strong>{site.title}</strong>
        {site.description && <span>{site.description}</span>}
      </span>
    </>
  )

  return (
    <div ref={setNodeRef} className="site" data-dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}>
      {isLoggedIn ? (
        <div className="site-tile site-admin" title={label}>
          <div className="site-face cursor-grab" {...listeners}>{contents}</div>
          <div className="edit-actions">
            <button {...attributes} {...listeners} className="drag-grip" aria-label={`拖动排序 ${site.title}`}>
              <GripVertical />
            </button>
            <button onClick={() => setShowEdit(true)} aria-label={`编辑网站 ${site.title}`} title="编辑网站">
              <Edit />
            </button>
            <button className="remove" onClick={() => onDelete?.(site)} aria-label={`删除网站 ${site.title}`} title="删除网站">
              <Trash2 />
            </button>
          </div>
        </div>
      ) : site.openMode === 'modal' ? (
        <button className="site-tile site-face" onPointerMove={tiltIcon} onClick={() => setShowIframe(true)}
          title={label} aria-haspopup="dialog">
          {contents}<PanelsTopLeft className="launch" aria-label="在弹窗中打开" />
        </button>
      ) : (
        <a className="site-tile site-face" onPointerMove={tiltIcon} href={url} title={label}
          target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener noreferrer' : undefined}>
          {contents}<LinkIcon className="launch" aria-label={newTab ? '新窗口打开' : '当前页面打开'} />
        </a>
      )}
      {showIframe && <IframeModal open onClose={() => setShowIframe(false)} url={url} title={site.title} />}
      {showEdit && <SiteEditDialog open onClose={() => setShowEdit(false)} site={site} />}
    </div>
  )
}
