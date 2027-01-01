import { ArrowRight, Eye, Gift, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/about')

const principles = [
  {
    title: '免费直接用',
    text: '核心功能不搞注册登录，也没有付费墙。公共的 Gemini 接口由于走官方计费，仅做了基础防刷限流。',
    icon: Gift
  },
  {
    title: '浏览器本地算',
    text: 'GPT 和 DeepSeek 的分词全在你的浏览器里用 WebAssembly 跑。输入的长文本只在你的设备内存里，根本不传服务器。',
    icon: ShieldCheck
  },
  {
    title: '计算依据全公开',
    text: '明确标出每种模型对应的分词器版本与词表来源。能精确计算的绝不用粗略乘除应付，没公开词表的就直说调用了官方计数接口。',
    icon: Eye
  }
]

export default function AboutPage() {
  return (
    <main className="relative overflow-hidden pb-16 sm:pb-24">
      {/* Background Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 size-[640px] rounded-full bg-cyan-500/10 blur-[130px]"
      />

      {/* Hero Section */}
      <section className="relative mx-auto max-w-[1120px] px-5 pt-12 pb-12 sm:px-8 sm:pt-16 sm:pb-16">
        <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
          SYSTEM MANIFESTO {'//'} ABOUT
        </span>
        <div className="mt-4 grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
          <h1 className="text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.15]">
            做一组真正实用、算得明白的 AI 长度工具。
          </h1>
          <div className="self-end border-l border-slate-200 dark:border-white/10 pl-6 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              Token Paper 是我们自用的工具：在把内容发给模型之前，清楚知道文本到底占了多少
              Token、会不会把上下文撑爆、如果要拆分怎么切才不伤语义。
            </p>
          </div>
        </div>
      </section>

      {/* Principles Section */}
      <section className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
        <div className="grid gap-5 sm:grid-cols-3">
          {principles.map((item) => {
            const Icon = item.icon
            return (
              <article
                key={item.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/80 p-6 sm:p-8 shadow-sm backdrop-blur-xl hover:border-cyan-500/40 dark:border-white/10 dark:bg-[#0d121c]/70 dark:shadow-2xl dark:hover:border-cyan-500/30 transition-colors"
              >
                <div>
                  <div className="flex size-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                    <Icon aria-hidden className="size-5" />
                  </div>
                  <h2 className="mt-6 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h2>
                  <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.text}
                  </p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* Operational Mechanism Section */}
      <section className="relative mx-auto mt-16 max-w-[1120px] px-5 sm:mt-20 sm:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-6 sm:p-9 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#0d121c]/70 dark:shadow-2xl">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                ARCHITECTURE {'//'} PRIVACY
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                本地算得动的绝不联网，远程调用的绝不留存。
              </h2>
            </div>
            <div className="space-y-4 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              <p>
                GPT 和 DeepSeek 的分词直接在浏览器里跑 WebAssembly。像 DeepSeek
                这种大词表也是在你切换模型时才按需拉取静态资源，正文全程不离网。
              </p>
              <p>
                Gemini 统一走 Google 官方{' '}
                <code className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-cyan-700 dark:border-white/10 dark:bg-[#07090e] dark:text-cyan-300">
                  countTokens
                </code>{' '}
                接口。我们用边缘代理只负责保护 API Key
                和防止接口被脚本刷爆，请求结束就丢弃，绝不存储任何文本。
              </p>
              <p className="text-slate-800 dark:text-slate-300 font-medium">
                这里没有对话机器人，不建数据库，也不存提示词。算完关掉网页，不留任何痕迹。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative mx-auto mt-10 max-w-[1120px] px-5 sm:px-8">
        <div className="flex flex-col gap-5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-6 sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:border-white/[0.08] dark:bg-[#090d16]/80">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            想确认数据如何流动，可以继续阅读详细的隐私说明文档。
          </p>
          <div>
            <Link
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-700 hover:border-cyan-500/40 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-cyan-500/40 dark:hover:text-cyan-300 transition-all active:scale-[0.98]"
              href="/privacy"
            >
              隐私说明
              <ArrowRight aria-hidden className="size-4 text-cyan-600 dark:text-cyan-400" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
