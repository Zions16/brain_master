import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

// Placeholder em zinc-500 (4.8:1) — zinc-400 reprova contraste.
const campoBase =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 shadow-card transition-[border-color,box-shadow] duration-150 placeholder:text-zinc-500 hover:border-zinc-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-500/15'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(campoBase, 'h-10', className)} {...props} />,
)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(campoBase, 'min-h-[88px] py-2.5 leading-relaxed', className)} {...props} />,
)
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative">
      <select ref={ref} className={cn(campoBase, 'h-10 cursor-pointer appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500" aria-hidden />
    </div>
  ),
)
Select.displayName = 'Select'

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-[13px] font-semibold text-zinc-800', className)} {...props} />
}

interface FieldProps {
  label: string
  htmlFor: string
  hint?: React.ReactNode
  error?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}

/** Rótulo acima, ajuda opcional e erro abaixo (nunca placeholder como rótulo). */
export function Field({ label, htmlFor, hint, error, required, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-brand-700" aria-hidden> *</span>}
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-erro`} className="text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-ajuda`} className="text-xs text-zinc-500">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function InputAddon({ prefix, suffix, children }: { prefix?: string; suffix?: string; children: React.ReactElement }) {
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">{prefix}</span>}
      {React.cloneElement(children as React.ReactElement<{ className?: string }>, {
        className: cn((children.props as { className?: string }).className, prefix && 'pl-10', suffix && 'pr-12'),
      })}
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">{suffix}</span>}
    </div>
  )
}
