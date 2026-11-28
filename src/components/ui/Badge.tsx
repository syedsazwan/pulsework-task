import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default:       'bg-indigo-100 text-indigo-700',
        critical:      'bg-red-100 text-red-700',
        high:          'bg-orange-100 text-orange-700',
        medium:        'bg-yellow-100 text-yellow-700',
        low:           'bg-green-100 text-green-700',
        backlog:       'bg-gray-100 text-gray-600',
        todo:          'bg-slate-100 text-slate-600',
        'in-progress': 'bg-blue-100 text-blue-700',
        review:        'bg-purple-100 text-purple-700',
        done:          'bg-emerald-100 text-emerald-700',
        outline:       'border border-gray-300 text-gray-600',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
