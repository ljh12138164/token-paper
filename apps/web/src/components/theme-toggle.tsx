'use client'

import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTheme } from '@/components/theme-provider'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <button
        type="button"
        disabled
        aria-label="切换明暗主题"
        className={`flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white/50 text-slate-400 opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 ${className}`}
      >
        <span className="size-4" />
      </button>
    )
  }

  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? '切换为浅色模式' : '切换为深色模式'}
      title={isDark ? '切换为浅色模式' : '切换为深色模式'}
      className={`group relative flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm transition-all hover:border-cyan-500/40 hover:text-cyan-600 active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:text-cyan-300 dark:shadow-none ${className}`}
    >
      {isDark ? (
        <Sun aria-hidden className="size-4 transition-transform group-hover:rotate-45" />
      ) : (
        <Moon aria-hidden className="size-4 transition-transform group-hover:-rotate-12" />
      )}
    </button>
  )
}
