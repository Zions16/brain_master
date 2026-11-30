'use client'
import * as React from 'react'
import * as M from '@radix-ui/react-dropdown-menu'
import { cn } from '@/lib/utils'

export const Menu = M.Root
export const MenuTrigger = M.Trigger
export const MenuGroup = M.Group

/** Dropdown com origem no gatilho (transform-origin do Radix). */
export function MenuContent({ className, align = 'end', sideOffset = 6, ...props }: React.ComponentPropsWithoutRef<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'z-50 min-w-[200px] origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-lg border border-zinc-200 bg-white p-1 shadow-pop data-[state=open]:animate-pop-in',
          className,
        )}
        {...props}
      />
    </M.Portal>
  )
}

export function MenuItem({ className, destructive, ...props }: React.ComponentPropsWithoutRef<typeof M.Item> & { destructive?: boolean }) {
  return (
    <M.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-700 outline-none transition-colors data-[disabled]:pointer-events-none data-[highlighted]:bg-zinc-100 data-[highlighted]:text-zinc-900 data-[disabled]:opacity-50 [&_svg]:text-zinc-500',
        destructive && 'text-red-700 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-800 [&_svg]:text-red-600',
        className,
      )}
      {...props}
    />
  )
}

export function MenuLabel({ className, ...props }: React.ComponentPropsWithoutRef<typeof M.Label>) {
  return <M.Label className={cn('px-2.5 pb-1 pt-2 text-xs font-semibold text-zinc-500', className)} {...props} />
}

export function MenuSeparator() {
  return <M.Separator className="my-1 h-px bg-zinc-100" />
}
