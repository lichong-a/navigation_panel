'use client'

import { useId, type ChangeEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SelectProps {
  label?: string
  options: { value: string; label: string }[]
  value?: string
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void
  error?: string
  required?: boolean
  className?: string
  placeholder?: string
}

export function Select({ label, options, value, onChange, error, required, className, placeholder = '请选择' }: SelectProps) {
  const id = useId()
  return (
    <div className={cn('min-w-0 w-full', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[var(--color-text-muted)] mb-1.5">
          {label}{required && <span className="ml-0.5 text-[var(--color-error)]">*</span>}
        </label>
      )}
      <div className="relative">
        <select id={id} required={required} value={value ?? ''} onChange={onChange}
          aria-invalid={!!error} aria-describedby={error ? id+'-error' : undefined}
          className="w-full appearance-none bg-[var(--field)] border border-[var(--color-border)] rounded-lg py-2 pl-3 pr-9 truncate">
          <option disabled value="">{placeholder}</option>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
      {error && <p id={id+'-error'} role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
    </div>
  )
}
