import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default:       'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
        critical:      'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300',
        high:          'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
        medium:        'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
        low:           'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
        backlog:       'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300',
        todo:          'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
        'in-progress': 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
        review:        'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300',
        done:          'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
        outline:       'border border-gray-300 text-gray-600 dark:border-slate-700 dark:text-slate-300',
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
