'use client'
import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

interface ContentProps extends Omit<React.ComponentPropsWithoutRef<typeof D.Content>, 'title'> {
  title: React.ReactNode
  description?: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
  icon?: React.ElementType
  tone?: 'neutral' | 'danger' | 'success' | 'brand'
}

const TONS = {
  neutral: 'bg-zinc-100 text-zinc-700',
  danger: 'bg-red-50 text-red-700',
  success: 'bg-emerald-50 text-emerald-700',
  brand: 'bg-brand-50 text-brand-700',
}

/** Modal centrado (origem central, sem escala a partir de 0). */
export function DialogContent({ title, description, size = 'md', icon: Icon, tone = 'neutral', className, children, ...props }: ContentProps) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
          'fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-pop focus:outline-none data-[state=open]:animate-pop-in',
          size === 'sm' && 'max-w-md',
          size === 'md' && 'max-w-lg',
          size === 'lg' && 'max-w-2xl',
          className,
        )}
        {...props}
      >
        <div className="flex items-start gap-3 border-b border-zinc-100 px-5 py-4">
          {Icon && (
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', TONS[tone])}>
              <Icon size={18} aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <D.Title className="text-base font-semibold text-zinc-900">{title}</D.Title>
            {description ? (
              <D.Description className="mt-0.5 text-[13px] leading-snug text-zinc-500">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{typeof title === 'string' ? title : 'Diálogo'}</D.Description>
            )}
          </div>
          <D.Close className="-mr-1 rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900" aria-label="Fechar">
            <X size={18} />
          </D.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </D.Content>
    </D.Portal>
  )
}

export function DialogBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('space-y-4 px-5 py-5', className)} {...props} />
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col-reverse gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3 sm:flex-row sm:justify-end', className)} {...props} />
}

/** Painel lateral (drawer) — usado para detalhes e no menu mobile. */
export function SheetContent({
  title,
  description,
  side = 'right',
  className,
  children,
  hideHeader,
  ...props
}: Omit<ContentProps, 'size'> & { side?: 'left' | 'right'; hideHeader?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-zinc-950/40 data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
          'fixed inset-y-0 z-50 flex w-full max-w-md flex-col bg-white shadow-pop focus:outline-none',
          side === 'right' ? 'right-0 border-l data-[state=open]:animate-slide-in-right' : 'left-0 border-r data-[state=open]:animate-slide-in-left',
          className,
        )}
        {...props}
      >
        <div className={cn('flex items-start gap-3 border-b border-zinc-100 px-5 py-4', hideHeader && 'sr-only')}>
          <div className="min-w-0 flex-1">
            <D.Title className="text-base font-semibold text-zinc-900">{title}</D.Title>
            {description ? (
              <D.Description className="mt-0.5 text-[13px] text-zinc-500">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{typeof title === 'string' ? title : 'Painel'}</D.Description>
            )}
          </div>
          <D.Close className="-mr-1 rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900" aria-label="Fechar">
            <X size={18} />
          </D.Close>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </D.Content>
    </D.Portal>
  )
}
