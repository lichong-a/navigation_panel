'use client'

import { useEffect, useState } from 'react'
import { Brand } from './Brand'
import { useSettingsStore } from '@/stores/settings'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore, type ThemeMode } from '@/stores/theme'
import { Globe, Wifi, User, LogOut, Settings, Sun, Moon, Monitor, Github } from 'lucide-react'
import { LoginDialog } from '@/components/features/LoginDialog'
import { SettingsDialog } from '@/components/features/SettingsDialog'

const themeConfig: Record<ThemeMode, { icon: typeof Sun; label: string }> = {
  dark: { icon: Moon, label: '暗色模式' },
  light: { icon: Sun, label: '亮色模式' },
  system: { icon: Monitor, label: '跟随系统' },
}

export function Header({ ready, groups, sites }: { ready: boolean; groups: number; sites: number }) {
  const { networkMode, setNetworkMode } = useSettingsStore()
  const { isLoggedIn, logout } = useAuthStore()
  const { mode, cycleMode } = useThemeStore()
  const [showLogin, setShowLogin] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    function sync() { setScrolled(window.scrollY > 10) }
    sync()
    window.addEventListener('scroll', sync, { passive: true })
    return () => window.removeEventListener('scroll', sync)
  }, [])

  const { icon: ThemeIcon, label } = themeConfig[mode]
  const isPublic = networkMode === 'public'
  const network = isPublic ? '公网' : '内网'

  return (
    <>
      <header className="mast" data-scrolled={scrolled}>
        <div className="page-width">
          <h1><Brand label="我的导航" /></h1>
          {ready && groups > 0 && (
            <div className="panel-summary">
              <span>{groups} 个分组</span>
              <span>{sites} 个网站</span>
            </div>
          )}
          {ready && (
            <div className="mast-actions">
              <a href="https://github.com/lichong-a/navigation_panel" target="_blank" rel="noopener noreferrer"
                title="GitHub" aria-label="RicPanel 的 GitHub 仓库">
                <Github />
              </a>
              <button onClick={cycleMode} title={label} aria-label={`切换主题，当前${label}`}>
                <ThemeIcon />
              </button>
              <span className="mast-rule" />
              <button className="network" data-network={networkMode} title={network}
                aria-label={`当前${network}，切换到${isPublic ? '内网' : '公网'}`}
                onClick={() => setNetworkMode(isPublic ? 'private' : 'public')}>
                {isPublic ? <Globe /> : <Wifi />}{network}
              </button>
              {isLoggedIn ? (
                <>
                  <button onClick={() => setShowSettings(true)} title="管理" aria-label="管理">
                    <Settings /><span>管理</span>
                  </button>
                  <button onClick={logout} title="退出" aria-label="退出">
                    <LogOut /><span>退出</span>
                  </button>
                </>
              ) : (
                <button className="login" onClick={() => setShowLogin(true)} title="登录" aria-label="登录">
                  <User />登录
                </button>
              )}
            </div>
          )}
        </div>
      </header>
      {showLogin && <LoginDialog open onClose={() => setShowLogin(false)} />}
      {showSettings && <SettingsDialog open onClose={() => setShowSettings(false)} />}
    </>
  )
}
