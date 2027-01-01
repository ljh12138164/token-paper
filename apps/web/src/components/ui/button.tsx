import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium outline-none transition-[background-color,color,border-color,box-shadow,transform] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#07090e] disabled:pointer-events-none disabled:opacity-40 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 shadow-sm dark:shadow-[0_0_20px_rgba(6,182,212,0.35)] dark:hover:shadow-[0_0_25px_rgba(6,182,212,0.5)]',
        primary:
          'bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 shadow-sm dark:shadow-[0_0_20px_rgba(6,182,212,0.35)] dark:hover:shadow-[0_0_25px_rgba(6,182,212,0.5)]',
        outline:
          'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-300 dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.08] dark:hover:border-white/30 backdrop-blur-md',
        ghost:
          'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white',
        secondary:
          'border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200 dark:border-slate-700/60 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700/80'
      },
      size: {
        default: 'h-11',
        sm: 'min-h-9 px-3 text-xs',
        icon: 'size-11 p-0'
      }
    },
    defaultVariants: { size: 'default', variant: 'default' }
  }
)

function Button({
  className,
  size,
  variant,
  ...props
}: React.ComponentProps<typeof ButtonPrimitive> & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive className={cn(buttonVariants({ className, size, variant }))} {...props} />
}

export { Button, buttonVariants }
