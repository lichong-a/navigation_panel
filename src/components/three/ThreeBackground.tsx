'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import { Brand, Wordmark } from '@/components/layout/Brand'

function LoadingDial() {
  return (
    <span className="loading-dial" role="status">
      <span>正在加载 3D 罗盘</span>
    </span>
  )
}

export function ThreeBackground({ compact = false }: { compact?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const dial = useRef<HTMLDivElement>(null)
  const viewer = useRef<HTMLDialogElement>(null)

  function closeViewer() {
    const dialog = viewer.current
    if (!dialog?.open) return
    if (root.current?.dataset.active) dialog.dataset.closing = 'true'
    else dialog.close()
  }

  useEffect(() => {
    const host = root.current!
    const plate = dial.current!
    const dialog = viewer.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let session: AbortController | undefined

    function start() {
      session?.abort()
      delete host.dataset.loading
      if (motion.matches || !window.WebGL2RenderingContext) return
      const controller = new AbortController()
      session = controller
      const { signal } = controller
      host.dataset.loading = 'true'
      // A stalled script or model request should leave a usable static compass.
      const timeout = window.setTimeout(() => controller.abort(), 25000)
      const clearDeadline = () => window.clearTimeout(timeout)
      signal.addEventListener('abort', () => {
        clearDeadline()
        delete host.dataset.loading
      }, { once: true })
      void import('./scene').then(({ startScene }) => {
        if (!signal.aborted) return startScene(host, plate, dialog, signal)
      }).catch(() => {
        if (!signal.aborted) {
          console.warn('3D scene unavailable. Using the static render.')
          controller.abort()
        }
      }).finally(clearDeadline)
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      session?.abort()
      motion.removeEventListener('change', start)
    }
  }, [])

  return (
    <div className="instrument" ref={root}>
      <div className="model-plate" ref={dial}>
        <Image className="compass-preview" src="/instrument/compass.webp" alt="RicPanel 机械罗盘"
          width={900} height={900} unoptimized priority />
        <LoadingDial />
        {!compact && (
          <button type="button" className="compass-trigger" aria-label="打开罗盘拆解动画"
            aria-haspopup="dialog" onClick={() => viewer.current?.showModal()} />
        )}
      </div>
      {!compact && (
        <>
          <div className="signature"><Wordmark /></div>
          <dialog className="viewer" aria-label="RicPanel 罗盘" ref={viewer}
            onCancel={event => { event.preventDefault(); closeViewer() }}>
            <div className="viewer-bar">
              <Brand label={<Wordmark />} />
            </div>
            <div className="exploded" aria-hidden="true" />
            <LoadingDial />
            <button className="viewer-surface" type="button" aria-label="返回导航"
              onClick={event => { if (!event.defaultPrevented) closeViewer() }} />
            <p className="viewer-hint">
              <span>左右拖动旋转 · 上下拖动拆合</span>
              点击画面返回
            </p>
          </dialog>
        </>
      )}
    </div>
  )
}
