'use client'

import { useState, useRef } from 'react'
import { Button, Input } from '@/components/ui'
import { Icon } from '@/components/icons/Icon'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'
import type { SiteIcon } from '@/types'
import { Upload, Globe, Search, Loader2 } from 'lucide-react'

interface IconPickerProps {
  value: SiteIcon
  loading: boolean
  setLoading: (loading: boolean) => void
  onChange: (icon: SiteIcon) => void
}

type TabType = 'upload' | 'favicon' | 'iconify'

export function IconPicker({ value, onChange, loading, setLoading }: IconPickerProps) {
  const { token } = useAuthStore()
  const [activeTab, setActiveTab] = useState<TabType>('iconify')
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<string[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [faviconUrl, setFaviconUrl] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 预设图标
  const presetIcons = [
    'mdi:link',
    'mdi:web',
    'mdi:github',
    'mdi:google',
    'mdi:youtube',
    'mdi:twitter',
    'mdi:facebook',
    'mdi:instagram',
    'mdi:linkedin',
    'mdi:reddit',
    'mdi:discord',
    'mdi:slack',
    'mdi:docker',
    'mdi:kubernetes',
    'mdi:aws',
    'mdi:azure',
    'mdi:google-cloud',
    'mdi:database',
    'mdi:code-tags',
    'mdi:file-document',
    'mdi:image',
    'mdi:video',
    'mdi:music',
    'mdi:gamepad-variant',
  ]

  // 上传图标
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !token) return

    setError('')
    setLoading(true)
    try {
      const result = await api.admin.uploadIcon(token, file)
      if (!result.url) throw new Error('Upload failed')
      onChange({ type: 'uploaded', value: result.url })
    } catch {
      setError('图标未能上传，请检查格式、大小和登录状态后重试。')
    } finally {
      setLoading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  // 获取 Favicon
  const handleFetchFavicon = async () => {
    if (!faviconUrl || !token) return

    setError('')
    setLoading(true)
    try {
      const result = await api.admin.getFavicon(token, faviconUrl)
      if ('url' in result) {
        onChange({ type: 'favicon', value: result.url })
      } else {
        setError('无法获取图标，请检查地址或改用上传。')
      }
    } catch {
      setError('无法获取图标，请检查地址或改用上传。')
    } finally {
      setLoading(false)
    }
  }

  // 搜索 Iconify
  const handleSearchIconify = async () => {
    if (!token || loading) return
    if (searchQuery.trim().length < 2) return setError('请输入至少两个字符进行搜索。')

    setError('')
    setLoading(true)
    setHasSearched(false)
    try {
      const result = await api.admin.searchIconify(token, searchQuery)
      setSearchResults(result.icons)
      setHasSearched(true)
    } catch {
      setError('未能完成搜索，请重试。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* 当前图标预览 */}
      <div className="icon-preview">
        <div className="grid place-items-center size-14 shrink-0 rounded-xl bg-white text-slate-800 shadow-sm">
          <Icon icon={value} size={38} />
        </div>
        <div className="min-w-0 text-sm text-[var(--color-text-muted)]">
          <p>
            {value.type === 'iconify'
              ? 'Iconify'
              : value.type === 'uploaded'
                ? '上传图标'
                : 'Favicon'}
          </p>
          <p className="truncate" title={value.value}>{value.value}</p>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="icon-modes">
        {[
          { key: 'iconify', label: 'Iconify', icon: Search },
          { key: 'upload', label: '上传', icon: Upload },
          { key: 'favicon', label: 'Favicon', icon: Globe },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={activeTab === tab.key}
            disabled={loading}
            onClick={() => { setError(''); setActiveTab(tab.key as TabType) }}
          >
            <tab.icon aria-hidden="true" size={15} />
            {tab.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-[var(--color-error)]" role="alert">{error}</p>}

      {/* Iconify 搜索 */}
      {activeTab === 'iconify' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              aria-label="搜索图标"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索图标..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  void handleSearchIconify()
                }
              }}
            />
            <Button type="button" aria-label="搜索" onClick={handleSearchIconify} disabled={loading}>
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
            </Button>
          </div>

          {/* 搜索结果或预设图标 */}
          <div className="icon-options">
            {hasSearched && searchResults.length === 0 ? (
              <div className="col-span-full text-center text-sm text-[var(--color-text-muted)] py-4">
                暂未返回图标，请换个关键词或稍后重试。
              </div>
            ) : (
              (searchResults.length > 0 ? searchResults : presetIcons).map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => onChange({ type: 'iconify', value: icon })}
                  disabled={loading}
                  title={icon} aria-label={icon} aria-pressed={value.type === 'iconify' && value.value === icon}
                >
                  <Icon icon={{ type: 'iconify', value: icon }} size={24} />
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* 上传 */}
      {activeTab === 'upload' && (
        <div className="space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <>
                <Upload size={18} />
                选择图片上传
              </>
            )}
          </Button>
          <p className="text-xs text-[var(--color-text-muted)]">
            支持 PNG、JPG、GIF、SVG、ICO，最大 2MB
          </p>
        </div>
      )}

      {/* Favicon */}
      {activeTab === 'favicon' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              aria-label="网站图标地址"
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (!loading) void handleFetchFavicon()
                }
              }}
              value={faviconUrl}
              onChange={(e) => setFaviconUrl(e.target.value)}
              placeholder="输入网站地址，如 https://example.com"
            />
            <Button type="button" aria-label="获取图标" onClick={handleFetchFavicon} disabled={loading}>
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Globe size={18} />}
            </Button>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            自动获取网站的 favicon 图标
          </p>
        </div>
      )}
    </div>
  )
}
