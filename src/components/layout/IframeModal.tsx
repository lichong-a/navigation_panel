'use client'

import { useState } from 'react'
import { ExternalLink, AlertCircle } from 'lucide-react'
import { Button, Dialog } from '@/components/ui'

interface IframeModalProps {
  open: boolean
  onClose: () => void
  url: string
  title: string
}

export function IframeModal({ open, onClose, url, title }: IframeModalProps) {
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const openTab = () => {
    window.open(url, '_blank', 'noopener,noreferrer')
    onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title={title} className="max-w-7xl site-window"
      action={<Button variant="ghost" size="sm" onClick={openTab} className="shrink-0">
        <ExternalLink size={16} />新窗口打开
      </Button>}>
      {status === 'loading' && <p role="status" className="absolute inset-0 grid place-items-center pointer-events-none">正在加载网站…</p>}
      {status === 'error' ? (
        <div role="alert" className="flex flex-col items-center justify-center gap-4 text-center p-8 h-full">
          <AlertCircle size={42} className="text-[var(--color-warning)]" />
          <p>无法在弹窗中打开此网站</p>
          <Button onClick={openTab}>在新窗口中打开</Button>
        </div>
      ) : (
        <iframe src={url} title={title} className="w-full h-full border-0"
          onLoad={() => setStatus('ready')} onError={() => setStatus('error')}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
      )}
    </Dialog>
  )
}
