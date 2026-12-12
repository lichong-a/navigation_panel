'use client'

import { useState } from 'react'
import { Dialog, Input, Button } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'
import { api, ApiError } from '@/lib/api'

interface LoginDialogProps {
  open: boolean
  onClose: () => void
}

export function LoginDialog({ open, onClose }: LoginDialogProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuthStore()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)

    try {
      const result = await api.login(username, password)
      login(result.token)
      setUsername('')
      setPassword('')
      onClose()
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? '用户名或密码不正确，请重试。' : '登录未完成，请稍后重试。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="管理员登录" className="max-w-md"
      footer={
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>取消</Button>
          <Button type="submit" form="login-form" disabled={loading}>
            {loading ? '登录中…' : '登录'}
          </Button>
        </div>
      }>
      <form id="login-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          autoComplete="username"
          label="用户名"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="请输入用户名"
          required
        />
        <Input
          autoComplete="current-password"
          label="密码"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="请输入密码"
          required
        />
        {error && (
          <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>
        )}
      </form>
    </Dialog>
  )
}
