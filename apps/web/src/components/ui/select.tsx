'use client'

import { Select as SelectPrimitive } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Select = SelectPrimitive.Root

export function SelectTrigger({ className, children, ...props }: SelectPrimitive.Trigger.Props) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        'flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 text-left text-sm font-medium text-slate-800 shadow-sm backdrop-blur-md outline-none transition-all hover:border-cyan-500/40 hover:bg-slate-50 focus-visible:border-cyan-500 focus-visible:ring-2 focus-visible:ring-cyan-500/20 cursor-pointer dark:border-white/10 dark:bg-[#0d111a]/80 dark:text-slate-200 dark:hover:bg-[#111726]',
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon>
        <ChevronDown
          aria-hidden
          className="size-4 text-slate-400 transition-transform duration-200"
        />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

export const SelectValue = SelectPrimitive.Value

export function SelectContent({ children }: { children: React.ReactNode }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        sideOffset={6}
        alignItemWithTrigger={false}
        className="z-50 w-[var(--anchor-width)] max-w-[calc(100vw-2rem)]"
      >
        <SelectPrimitive.Popup className="max-h-[min(28rem,var(--available-height))] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl backdrop-blur-xl outline-none dark:border-white/10 dark:bg-[#0d111a]/95 dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
          <SelectPrimitive.List className="max-h-[min(28rem,var(--available-height))] overflow-y-auto py-1">
            {children}
          </SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

export function SelectGroup({ children }: { children: React.ReactNode }) {
  return <SelectPrimitive.Group>{children}</SelectPrimitive.Group>
}

export function SelectLabel({ children }: { children: React.ReactNode }) {
  return (
    <SelectPrimitive.GroupLabel className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
      {children}
    </SelectPrimitive.GroupLabel>
  )
}

export function SelectItem({ className, children, ...props }: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      className={cn(
        'grid min-h-10 cursor-pointer grid-cols-[1fr_auto] items-center gap-3 rounded-lg px-3 text-sm text-slate-700 outline-none transition-colors data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900 data-[selected]:font-semibold data-[selected]:text-cyan-600 dark:text-slate-300 dark:data-[highlighted]:bg-white/[0.08] dark:data-[highlighted]:text-white dark:data-[selected]:text-cyan-400',
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator>
        <Check aria-hidden className="size-4 text-cyan-600 dark:text-cyan-400" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

export function SelectSeparator() {
  return <SelectPrimitive.Separator className="my-1 h-px bg-slate-200 dark:bg-white/10" />
}
