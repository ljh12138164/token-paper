'use client'

import { ArrowLeft, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'
import { FailureState } from '@/components/failure-state'

export function ErrorActions({ reset }: { reset: () => void }) {
  return (
    <>
      <button
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-5 text-sm font-semibold text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.35)] hover:bg-cyan-400 active:scale-[0.98] transition-all"
        type="button"
        onClick={reset}
      >
        <RotateCcw aria-hidden className="size-4" />
        重新尝试
      </button>
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 text-sm font-semibold text-slate-200 hover:border-white/20 hover:bg-white/[0.08] active:scale-[0.98] transition-all"
        href="/"
      >
        <ArrowLeft aria-hidden className="size-4" />
        返回首页
      </Link>
    </>
  )
}

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <FailureState
      code="500"
      interrupted
      label="页面加载中断"
      title="这次计算没有完成。"
      description="页面在加载或计算时遇到了问题。先重新尝试；如果问题仍然出现，返回首页再进入对应工具。"
      actions={<ErrorActions reset={reset} />}
    />
  )
}
