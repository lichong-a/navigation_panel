'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { ThreeBackground } from '@/components/three/ThreeBackground'
import { GroupList } from '@/components/features/GroupList'
import { useSitesStore } from '@/stores/sites'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'
import { Button } from '@/components/ui'

export default function HomePage() {
  const router = useRouter()
  const { setData, setLoading, isLoading, groups, sites } = useSitesStore()
  const editing = useAuthStore(state => state.isLoggedIn)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const status = await api.getSetupStatus()
        if (!current) return
        if (!status.initialized) {
          router.replace('/setup')
          return
        }
        setChecking(false)
        const data = await api.getSites()
        if (current) setData(data)
      } catch {
        if (current) setError('导航加载失败，请重试。')
      }
    }
    void load()
    return () => { current = false }
  }, [router, setData, setLoading, attempt])

  const loading = checking || isLoading
  const visible = sites.filter(site => site.enabled)
  // Keep long lists in rows so one large collection cannot push all others below it.
  const fitsSides = groups.length >= 2 && groups.slice(0, 2).every(group =>
    visible.filter(site => site.groupId === group.id).length <= 8)
  const paired = !editing && !error && (loading || fitsSides)
  return (
    <div className="panel">
      <Header ready={!loading} groups={groups.length} sites={visible.length} />
      <main className="page-width panel-content" data-paired={paired} data-editing={editing}>
        <ThreeBackground />
        {error ? (
          <div role="alert" className="panel-status">
            <p>{error}</p>
            <Button onClick={() => setAttempt(value => value + 1)}><RefreshCw size={16} />重新加载</Button>
          </div>
        ) : loading ? (
          <div className="group-list" role="status" aria-label="正在加载导航">
            {[1,2].map(id => <div key={id} className="site-group skeleton" />)}
          </div>
        ) : (
          <GroupList />
        )}
      </main>
    </div>
  )
}
