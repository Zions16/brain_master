import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

// Pares texto/fundo verificados ≥ 4.8:1 (WCAG AA) contra o próprio tint.
const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
  {
    variants: {
      tone: {
        neutral: 'bg-zinc-100 text-zinc-700 ring-zinc-200',
        success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
        warning: 'bg-amber-50 text-amber-800 ring-amber-200',
        danger: 'bg-red-50 text-red-700 ring-red-200',
        info: 'bg-sky-50 text-sky-800 ring-sky-200',
        brand: 'bg-brand-50 text-brand-800 ring-brand-200',
        violet: 'bg-violet-50 text-violet-700 ring-violet-200',
        dark: 'bg-zinc-900 text-white ring-zinc-900',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

export { badgeVariants }
