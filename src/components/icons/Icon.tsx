'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Icon as IconifyIcon } from '@iconify/react'
import { Globe } from 'lucide-react'
import type { SiteIcon } from '@/types'
import { cn } from '@/lib/utils'

interface IconProps {
  icon: SiteIcon
  size?: number
  className?: string
}

export function Icon({ icon, size = 24, className }: IconProps) {
  const [failed, setFailed] = useState('')
  const fallback = <Globe size={size} className={className} aria-hidden="true" />
  if (!icon?.value) return fallback

  if (icon.type === 'iconify') {
    return <IconifyIcon icon={icon.value} width={size} height={size}
      className={cn('text-current', className)} fallback={fallback} />
  }

  if ((icon.type === 'uploaded' || icon.type === 'favicon') && failed !== icon.value) {
    return <Image unoptimized src={icon.value} alt="" width={size} height={size}
      className={cn('object-contain', className)} style={{ width: size, height: size }}
      onError={() => setFailed(icon.value)} />
  }
  return fallback
}
