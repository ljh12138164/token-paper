import { ArrowLeft, Braces } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { FailureState } from '@/components/failure-state'

export const metadata: Metadata = {
  title: '页面未找到',
  robots: { index: false, follow: false }
}

export default function NotFound() {
  return (
    <FailureState
      code="404"
      label="页面未找到"
      title="这个地址没有对应的工具。"
      description="链接可能已经失效，或者地址中有一处输入错误。你可以回到首页重新选择，也可以直接开始计算 Token。"
      actions={
        <>
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-cyan-500 px-5 text-sm font-semibold text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.35)] hover:bg-cyan-400 active:scale-[0.98] transition-all"
            href="/"
          >
            <ArrowLeft aria-hidden className="size-4" />
            返回首页
          </Link>
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 text-sm font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-300 active:scale-[0.98] transition-all"
            href="/tokenizer"
          >
            <Braces aria-hidden className="size-4" />
            开始分词
          </Link>
        </>
      }
    />
  )
}
