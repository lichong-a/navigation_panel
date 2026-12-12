'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CheckCircle, ShieldCheck } from 'lucide-react'
import { Input, Button } from '@/components/ui'
import { Brand } from '@/components/layout/Brand'
import { ThreeBackground } from '@/components/three/ThreeBackground'
import { api } from '@/lib/api'
import './setup.css'

const steps = ['设置用户名', '设置密码', '确认设置']

export default function SetupPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>('checking')
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (status !== 'checking') return
    let active = true
    api.getSetupStatus().then(result => {
      if (!active) return
      if (result.initialized) router.replace('/')
      else setStatus('ready')
    }).catch(() => {
      if (active) setStatus('error')
    })
    return () => { active = false }
  }, [router, status])

  useEffect(() => {
    if (step === 4) {
      const timeout = window.setTimeout(() => router.replace('/'), 2000)
      return () => clearTimeout(timeout)
    }
    if (status === 'ready') form.current?.querySelector<HTMLElement>('input, button[type="submit"]')?.focus()
  }, [router, step, status])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    if (step === 1 && username.length < 3) return setError('用户名至少需要 3 个字符')
    if (step === 2 && password.length < 6) return setError('密码至少需要 6 个字符')
    if (step === 2 && password !== confirmation) return setError('两次输入的密码不一致')
    setError('')
    if (step < 3) {
      setStep(step + 1)
      return
    }
    setLoading(true)
    try {
      await api.initSetup(username, password)
      setStep(4)
    } catch {
      setError('未能完成初始化，请检查账户信息或刷新页面确认设置状态。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="panel setup">
      <div className="page-width">
        <Brand />
        <ThreeBackground compact />
        <section>
          <h1>欢迎使用 RicPanel</h1>
          <p>设置管理员账户，开始使用个人导航面板</p>
          <div className="setup-box">
            {status === 'checking' ? <p role="status">正在检查设置状态…</p> :
              status === 'error' ? (
                <div role="alert" className="space-y-4">
                  <p>无法获取初始化状态。</p>
                  <Button onClick={() => setStatus('checking')}>重新加载</Button>
                </div>
              ) : step === 4 ? (
                <div role="status" className="space-y-4">
                  <CheckCircle size={36} className="text-[var(--color-success)]" />
                  <h2>设置完成！</h2><p>正在跳转到主页…</p>
                </div>
              ) : (
                <form key={step} ref={form} onSubmit={submit} className="space-y-5">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="text-[var(--accent)]" />
                    <h2>{steps[step - 1]}</h2>
                    <span className="ml-auto text-sm text-[var(--color-text-muted)]">第 {step} 步 / 共 3 步</span>
                  </div>
                  <div className="setup-progress" aria-hidden="true">
                    {steps.map((label,index) => <span key={label} data-active={index < step} />)}
                  </div>
                  {step === 1 && (
                    <Input label="用户名" autoComplete="username" placeholder="至少 3 个字符" required
                      value={username} error={error} onChange={e => { setUsername(e.target.value); setError('') }} />
                  )}
                  {step === 2 && (
                    <>
                      <Input type="password" label="密码" autoComplete="new-password"
                        placeholder="至少 6 个字符" required value={password}
                        error={password.length < 6 ? error : ''}
                        onChange={e => { setPassword(e.target.value); setError('') }} />
                      <Input type="password" label="确认密码" autoComplete="new-password"
                        placeholder="请再次输入密码" required value={confirmation}
                        error={password.length >= 6 ? error : ''}
                        onChange={e => { setConfirmation(e.target.value); setError('') }} />
                    </>
                  )}
                  {step === 3 && (
                    <>
                      <div className="flex justify-between gap-4"><span>用户名</span><strong className="break-all">{username}</strong></div>
                      <div className="flex justify-between"><span>密码</span><span>••••••••</span></div>
                      {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
                    </>
                  )}
                  <div className="flex gap-3 pt-2">
                    {step > 1 && <Button type="button" disabled={loading} variant="secondary"
                      onClick={() => { setStep(step - 1); setError('') }}>返回</Button>}
                    <Button type="submit" disabled={loading} className="flex-1 h-12 text-base">
                      {loading ? '正在设置…' : step === 3 ? '完成设置' : '下一步'}
                      {!loading && <ArrowRight size={18} />}
                    </Button>
                  </div>
                </form>
              )}
          </div>
        </section>
      </div>
    </main>
  )
}
