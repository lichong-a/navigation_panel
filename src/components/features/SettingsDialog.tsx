'use client'

import { useState, useEffect, useRef } from 'react'
import { Dialog, Input, Button } from '@/components/ui'
import { ConfirmDialog } from './ConfirmDialog'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'
import type { SitesData } from '@/types'
import { User, Download, Upload, FileDown } from 'lucide-react'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { token } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'account' | 'import-export'>('account')

  // 账户相关
  const [username, setUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [fetching, setFetching] = useState(true)
  const [accountLoading, setAccountLoading] = useState(false)
  const [accountError, setAccountError] = useState('')
  const [accountSuccess, setAccountSuccess] = useState('')

  // 导入导出相关
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importLoading, setImportLoading] = useState(false)
  const [preview, setPreview] = useState<{ name: string; data: SitesData } | null>(null)

  const [exporting, setExporting] = useState<'json' | 'zip' | null>(null)
  const [transferError, setTransferError] = useState('')

  // 加载账户信息
  useEffect(() => {
    if (!open || !token) return
    let active = true
    setFetching(true)
    api.admin.getAccount(token).then(data => {
      if (active) setUsername(data.username)
    }).catch(() => {
      if (active) setAccountError('加载账户失败，请重新登录后重试。')
    }).finally(() => {
      if (active) setFetching(false)
    })
    return () => { active = false }
  }, [open, token])

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (accountLoading || !token || fetching) return
    setAccountError('')
    setAccountSuccess('')
    setAccountLoading(true)

    try {
      const updates: { username?: string; password?: string } = {}
      if (username) updates.username = username
      if (newPassword) updates.password = newPassword

      await api.admin.updateAccount(token, updates)
      setAccountSuccess('更新成功')
      setNewPassword('')
    } catch {
      setAccountError('账户未能更新，请检查输入和登录状态后重试。')
    } finally {
      setAccountLoading(false)
    }
  }

  const handleExport = async (format: 'json' | 'zip') => {
    if (!token || exporting) return
    setExporting(format)
    setTransferError('')
    try {
      const full = format === 'zip'
      const blob = full
        ? await api.admin.exportAll(token)
        : new Blob([JSON.stringify(await api.admin.exportData(token), null, 2)], { type: 'application/json' })
      if (full && blob.type !== 'application/zip') throw new Error('Invalid backup')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${full ? 'nav-panel-backup' : 'sites'}-${new Date().toISOString().slice(0, 10)}.${format}`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setTransferError('未能导出，请检查登录状态后重试。')
    } finally {
      setExporting(null)
    }
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !token || importLoading) return
    setTransferError('')
    setImportLoading(true)
    try {
      const text = await file.text()
      const data: SitesData = JSON.parse(text)
      if (!Array.isArray(data?.groups) || !Array.isArray(data?.sites)) {
        setTransferError('文件格式不正确，请选择导出的 sites.json。')
        return
      }
      setPreview({ name: file.name, data })
    } catch (err) {
      setTransferError(err instanceof SyntaxError ? '无法解析文件，请选择有效的 JSON。' : '导入未完成，请刷新确认数据后重试。')
    } finally {
      setImportLoading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  if (preview && token && open) {
    return (
      <ConfirmDialog title="覆盖当前导航" confirmText="确认导入" onCancel={() => setPreview(null)}
        failureText="导入未完成，请刷新确认数据后重试。"
        onConfirm={async () => {
          await api.admin.importData(token, preview.data)
          window.location.reload()
        }}>
        将导入「{preview.name}」中的 {preview.data.groups.length} 个分组和 {preview.data.sites.length} 个网站，
        <strong>完全覆盖当前数据</strong>。此操作无法撤销。
      </ConfirmDialog>
    )
  }

  return (
    <Dialog open={open} onClose={onClose} title="管理设置" className="max-w-2xl">
      {/* Tab 切换 */}
      <div className="flex gap-2 mb-6 border-b border-[var(--color-border)] pb-4">
        <button
          aria-pressed={activeTab === 'account'}
          onClick={() => setActiveTab('account')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'account'
              ? 'bg-[var(--color-primary)] text-white'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          <User size={16} className="inline mr-2" />
          账户设置
        </button>
        <button
          aria-pressed={activeTab === 'import-export'}
          onClick={() => setActiveTab('import-export')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'import-export'
              ? 'bg-[var(--color-primary)] text-white'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          <Download size={16} className="inline mr-2" />
          导入导出
        </button>
      </div>

      {/* 账户设置 */}
      {activeTab === 'account' && (
        <form onSubmit={handleUpdateAccount} className="space-y-4">
          {fetching && <p role="status">正在加载账户…</p>}
          <Input
            disabled={fetching}
            autoComplete="username"
            minLength={3}
            label="用户名"
            value={username}
            onChange={e => { setAccountSuccess(''); setUsername(e.target.value) }}
            placeholder="用户名"
          />
          <Input
            autoComplete="new-password"
            minLength={6}
            label="新密码（留空不修改）"
            type="password"
            value={newPassword}
            onChange={e => { setAccountSuccess(''); setNewPassword(e.target.value) }}
            placeholder="新密码"
          />
          {accountError && <p role="alert" className="text-sm text-[var(--color-error)]">{accountError}</p>}
          {accountSuccess && <p role="status" className="text-sm text-[var(--color-success)]">{accountSuccess}</p>}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={fetching || accountLoading}>
              {accountLoading ? '保存中...' : '保存'}
            </Button>
          </div>
        </form>
      )}

      {/* 导入导出 */}
      {activeTab === 'import-export' && (
        <div className="space-y-6">
          {transferError && <p role="alert" className="text-sm text-[var(--color-error)]">{transferError}</p>}
          <div className="p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
            <h3 className="font-medium text-[var(--color-text)] mb-3 flex items-center gap-2">
              <Download size={18} />
              导出数据
            </h3>
            <p className="text-sm text-[var(--color-text-muted)] mb-4">
              导出网站配置数据，可用于备份或迁移
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" disabled={!!exporting || importLoading} onClick={() => handleExport('json')} className="gap-2">
                <FileDown size={16} />
                {exporting === 'json' ? '正在导出…' : '导出 sites.json'}
              </Button>
              <Button variant="secondary" disabled={!!exporting || importLoading} onClick={() => handleExport('zip')} className="gap-2">
                <Download size={16} />
                {exporting === 'zip' ? '正在打包…' : '完整备份'}
              </Button>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
            <h3 className="font-medium text-[var(--color-text)] mb-3 flex items-center gap-2">
              <Upload size={18} />
              导入数据
            </h3>
            <p className="text-sm text-[var(--color-text-muted)] mb-4">
              导入 sites.json 文件，将<strong>完全覆盖</strong>当前数据
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImport}
              className="hidden"
            />
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={importLoading || !!exporting}
              className="gap-2"
            >
              <Upload size={16} />
              {importLoading ? '导入中...' : '选择文件导入'}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
