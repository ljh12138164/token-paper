'use client'

import { Menu, Terminal } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { HoverPrefetchLink } from '@/components/hover-prefetch-link'
import { ThemeToggle } from '@/components/theme-toggle'

const navigation = [
  { href: '/', label: '首页' },
  { href: '/tokenizer', label: '分词计算', hoverPrefetch: true },
  { href: '/compare', label: '对比计费', hoverPrefetch: true },
  { href: '/models', label: '模型目录' },
  { href: '/prompt-splitter', label: '提示词分割', hoverPrefetch: true },
  { href: '/context-window', label: '上下文窗口', hoverPrefetch: true },
  { href: '/mcp-guide', label: 'MCP' },
  { href: '/about', label: '关于' }
]

export function SiteHeader() {
  const pathname = usePathname()
  const mobileMenu = useRef<HTMLDetailsElement>(null)

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#07090e]/80">
      <div className="relative mx-auto flex h-[72px] w-[min(1120px,calc(100%_-_40px))] items-center justify-between max-md:w-[min(680px,calc(100%_-_28px))]">
        <Link
          href="/"
          className="group inline-flex shrink-0 items-center gap-3 whitespace-nowrap active:scale-[0.98] transition-transform"
        >
          <div className="relative flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 shadow-inner transition-colors group-hover:border-cyan-500/40 group-hover:shadow-[0_0_12px_rgba(6,182,212,0.25)] dark:border-white/10 dark:bg-[#0d111a]">
            <Image
              aria-hidden
              alt=""
              className="size-5 shrink-0"
              height="20"
              src="/icon.svg"
              width="20"
            />
          </div>
          <span className="font-sans text-base font-bold tracking-tight text-slate-900 group-hover:text-cyan-600 transition-colors dark:text-white dark:group-hover:text-cyan-400">
            Token Paper
          </span>
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-medium text-emerald-600 sm:inline-flex dark:text-emerald-400">
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse dark:bg-emerald-400" />
            WASM
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden items-center gap-3 md:flex">
          <nav aria-label="主导航" className="flex items-center gap-1.5">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              return (
                <HoverPrefetchLink
                  key={item.href}
                  href={item.href}
                  hoverPrefetch={pathname === '/' && item.hoverPrefetch}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex min-h-9 items-center rounded-lg px-3.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                    isActive
                      ? 'border border-cyan-500/30 bg-cyan-500/10 text-cyan-700 shadow-sm dark:text-cyan-300 dark:shadow-[0_0_14px_rgba(6,182,212,0.18)]'
                      : 'border border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:border-white/10 dark:hover:bg-white/[0.04] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </HoverPrefetchLink>
              )
            })}
          </nav>
          <div className="h-5 w-px bg-slate-200 dark:bg-white/10" aria-hidden />
          <ThemeToggle />
        </div>

        {/* Mobile Nav */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <details ref={mobileMenu} className="group">
            <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:text-white [&::-webkit-details-marker]:hidden">
              <Menu aria-hidden className="size-4" />
              菜单
            </summary>
            <nav
              aria-label="移动端主导航"
              className="absolute inset-x-0 top-[72px] rounded-b-2xl border border-t-0 border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-2xl dark:border-white/10 dark:bg-[#07090e]/95 dark:shadow-2xl"
            >
              {navigation.map((item) => {
                const isActive = pathname === item.href
                return (
                  <HoverPrefetchLink
                    key={item.href}
                    href={item.href}
                    hoverPrefetch={pathname === '/' && item.hoverPrefetch}
                    onClick={() => mobileMenu.current?.removeAttribute('open')}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-11 items-center justify-between rounded-lg px-3.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-cyan-500/10 text-cyan-700 border border-cyan-500/20 dark:text-cyan-400'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="size-1.5 rounded-full bg-cyan-500 shadow-[0_0_6px_#06b6d4] dark:bg-cyan-400 dark:shadow-[0_0_6px_#22d3ee]" />
                    )}
                  </HoverPrefetchLink>
                )
              })}
            </nav>
          </details>
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="relative mt-24 border-t border-slate-200 bg-slate-50 py-14 text-xs text-slate-600 dark:border-white/[0.08] dark:bg-[#05070a] dark:text-slate-500">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />
      <div className="mx-auto flex w-[min(1120px,calc(100%_-_40px))] flex-col gap-6 max-md:w-[min(680px,calc(100%_-_28px))] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Terminal aria-hidden className="size-4 text-cyan-600 dark:text-cyan-400/80" />
          <p className="text-slate-600 dark:text-slate-400">
            免费、透明、本地优先的 AI 文本测量工作台。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 font-medium text-slate-600 dark:text-slate-400">
          <Link
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="/about"
          >
            关于
          </Link>
          <Link
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="/privacy"
          >
            隐私说明
          </Link>
          <a
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="https://news.ljhboard.cn/"
            rel="noreferrer"
            target="_blank"
          >
            今日热点
          </a>
          <a
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="https://blog.ljhboard.cn/"
            rel="noreferrer"
            target="_blank"
          >
            ljh.notes
          </a>
          <a
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="https://tools.ljhboard.cn/"
            rel="noreferrer"
            target="_blank"
          >
            LJH Tools
          </a>
          <a
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
          >
            浙ICP备2026067260号-1
          </a>
          <a
            className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            href="https://beian.mps.gov.cn/#/query/webSearch?code=33010202006610"
            target="_blank"
            rel="noopener noreferrer"
          >
            浙公网安备33010202006610号
          </a>
        </div>
      </div>
    </footer>
  )
}
