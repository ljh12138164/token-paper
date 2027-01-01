import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import type * as React from 'react'
import { cn } from '@/lib/utils'

function Tabs(props: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root {...props} />
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 backdrop-blur-md dark:border-white/10 dark:bg-[#0d111a]/80',
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Tab>) {
  return (
    <TabsPrimitive.Tab
      className={cn(
        'relative min-h-9 cursor-pointer rounded-lg px-3.5 text-xs font-medium text-slate-600 outline-none transition-all hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-cyan-500 data-[selected]:bg-white data-[selected]:text-cyan-700 data-[selected]:border data-[selected]:border-slate-200 data-[selected]:shadow-sm dark:text-slate-400 dark:hover:text-white dark:data-[selected]:bg-cyan-500/15 dark:data-[selected]:text-cyan-300 dark:data-[selected]:border-cyan-500/30 dark:data-[selected]:shadow-[0_0_12px_rgba(6,182,212,0.15)]',
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Panel>) {
  return <TabsPrimitive.Panel className={cn('outline-none', className)} {...props} />
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
