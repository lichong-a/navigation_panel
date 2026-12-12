'use client'

import { useState } from 'react'
import { Dialog, Input, Button, Select, Switch } from '@/components/ui'
import { IconPicker } from './IconPicker'
import { useAuthStore } from '@/stores/auth'
import { useSitesStore } from '@/stores/sites'
import { api, ApiError } from '@/lib/api'
import type { Site, SiteIcon, OpenMode } from '@/types'
import './site-editor.css'

interface SiteEditDialogProps {
  open: boolean
  onClose: () => void
  site: Site | null
  groupId?: string
}

export function SiteEditDialog({ open, onClose, site, groupId }: SiteEditDialogProps) {
  const { token } = useAuthStore()
  const { groups, addSite, updateSite } = useSitesStore()

  const [formData, setFormData] = useState<{
    groupId: string
    title: string
    description: string
    icon: SiteIcon
    publicUrl: string
    privateUrl: string
    openMode: OpenMode
    tags: string[]
    enabled: boolean
  }>(() => ({
    groupId: site?.groupId ?? groupId ?? groups[0]?.id ?? '',
    title: site?.title ?? '',
    description: site?.description ?? '',
    icon: site?.icon ?? { type: 'iconify', value: 'mdi:link' },
    publicUrl: site?.publicUrl ?? '',
    privateUrl: site?.privateUrl ?? '',
    openMode: site?.openMode ?? 'blank',
    tags: site?.tags ?? [],
    enabled: site?.enabled ?? true,
  }))
  const [error, setError] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [iconLoading, setIconLoading] = useState(false)

  const handleIconChange = (icon: SiteIcon) => {
    setFormData((prev) => ({ ...prev, icon }))
  }

  const handleAddTag = () => {
    const tag = tagInput.trim()
    if (tag && !formData.tags.includes(tag)) {
      setFormData((prev) => ({ ...prev, tags: [...prev.tags, tag] }))
      setTagInput('')
    }
  }

  const handleRemoveTag = (tag: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token || loading || iconLoading) return
    setError('')

    setLoading(true)
    try {
      if (site?.id) {
        // 更新
        const updated = await api.admin.updateSite(token, site.id, formData)
        updateSite(site.id, updated)
      } else {
        // 创建
        const created = await api.admin.createSite(token, formData)
        addSite(created)
      }
      onClose()
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401
        ? '登录已失效，请重新登录。'
        : '网站未能保存，请确认信息后重试。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={site?.id ? '编辑网站' : '添加网站'}
      className="max-w-3xl site-editor"
      dismissOnBackdrop={false}
      closeDisabled={loading}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {error && <span role="alert" className="mr-auto text-sm text-[var(--color-error)]">{error}</span>}
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button type="submit" form="site-form" disabled={loading || iconLoading}>
            {loading ? '保存中…' : iconLoading ? '图标处理中…' : '保存'}
          </Button>
        </div>
      }
    >
      <form id="site-form" onSubmit={handleSubmit}>
        <div className="site-fields min-w-0 space-y-4">
          {/* 基本信息 */}
          <div className="grid sm:grid-cols-2 gap-3">
            <Select
              label="所属分组"
              value={formData.groupId}
              onChange={(e) => setFormData((prev) => ({ ...prev, groupId: e.target.value }))}
              options={groups.map((g) => ({ value: g.id, label: g.name }))}
              required
            />
            <Input
              label="标题"
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="网站标题"
              required
            />
          </div>

          <Input
            label="描述"
            value={formData.description}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="网站描述（可选）"
          />

          {/* URL */}
          <div className="grid gap-4">
            <Input
              label="公网地址"
              type="url"
              value={formData.publicUrl}
              onChange={(e) => setFormData((prev) => ({ ...prev, publicUrl: e.target.value }))}
              placeholder="https://example.com"
              required
            />
            <Input
              label="内网地址"
              type="url"
              value={formData.privateUrl}
              onChange={(e) => setFormData((prev) => ({ ...prev, privateUrl: e.target.value }))}
              placeholder="http://192.168.1.1:8080"
            />
          </div>

          {/* 打开方式 */}
          <Select
            label="打开方式"
            value={formData.openMode}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, openMode: e.target.value as OpenMode }))
            }
            options={[
              { value: 'blank', label: '新窗口打开' },
              { value: 'current', label: '当前页面打开' },
              { value: 'modal', label: '弹窗打开' },
            ]}
          />

          {formData.openMode === 'modal' && (
            <p className="text-sm text-[var(--color-warning)]">
              部分网站禁止嵌入，可能无法在弹窗中显示。
            </p>
          )}

          {/* 标签 */}
          <div>
            <label htmlFor="site-tag" className="block text-sm font-medium text-[var(--color-text-muted)] mb-1.5">
              标签
            </label>
            <div className="flex gap-2 mb-2">
              <Input
                id="site-tag"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="输入标签"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    handleAddTag()
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={handleAddTag} className="shrink-0">
                添加
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex max-w-full wrap-anywhere items-center gap-1 px-2 py-1 rounded-md bg-[var(--color-surface-hover)] text-sm"
                >
                  {tag}
                  <button
                    type="button"
                    aria-label={`移除标签 ${tag}`}
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:text-[var(--color-text)]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
          <Switch
            checked={formData.enabled}
            onChange={(checked) => setFormData((prev) => ({ ...prev, enabled: checked }))}
            label="启用"
          />
        </div>
        <fieldset className="site-art min-w-0">
          <legend className="mb-1.5 text-sm font-medium">
            图标<span className="ml-0.5 text-[var(--color-error)]">*</span>
          </legend>
          <IconPicker loading={iconLoading} setLoading={setIconLoading} value={formData.icon} onChange={handleIconChange} />
        </fieldset>
      </form>
    </Dialog>
  )
}
