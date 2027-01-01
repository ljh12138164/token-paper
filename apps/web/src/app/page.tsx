import {
  ArrowRight,
  Braces,
  Cpu,
  Gauge,
  Scissors,
  ShieldCheck,
  Sparkles,
  Terminal
} from 'lucide-react'
import Link from 'next/link'
import { HoverPrefetchLink } from '@/components/hover-prefetch-link'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/')

const tools = [
  {
    href: '/tokenizer',
    title: '分词计算',
    description: '比较 GPT、DeepSeek 与 Gemini 的输入 Token 数，查看词表切片与计算位置。',
    meta: 'BPE · tiktoken · WASM 本地引擎',
    tag: '零数据上传',
    icon: Braces
  },
  {
    href: '/prompt-splitter',
    title: '提示词分割',
    description: '按真实 Token 上限拆分长提示词，保留段落与标点自然语义边界。',
    meta: '贪心装箱算法 · 浏览器本地计算',
    tag: '长文本解构',
    icon: Scissors
  },
  {
    href: '/context-window',
    title: '上下文窗口',
    description: '检查输入占模型总容量的比例，精确计算输出预留与窗口余量。',
    meta: '模型官方参数 · 容量实时对照',
    tag: '超限防御',
    icon: Gauge
  }
]

export default function Home() {
  return (
    <main className="relative overflow-hidden">
      {/* Ambient background glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 size-[680px] rounded-full bg-cyan-500/10 blur-[130px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-[500px] -left-48 size-[480px] rounded-full bg-emerald-500/5 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-[800px] -right-48 size-[480px] rounded-full bg-cyan-500/5 blur-[120px]"
      />

      {/* Hero Section */}
      <section className="relative mx-auto grid max-w-[1120px] gap-12 px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24 lg:grid-cols-[1.12fr_.88fr] lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-mono font-medium text-cyan-700 shadow-sm dark:text-cyan-300 dark:shadow-[0_0_15px_rgba(6,182,212,0.2)]">
            <span className="size-1.5 rounded-full bg-cyan-500 animate-pulse dark:bg-cyan-400" />
            <span>AI 长度工程工作台</span>
          </div>

          <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl lg:text-[68px] lg:leading-[1.08] dark:text-white">
            把提示词算清楚，
            <br />
            <span className="bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent dark:from-cyan-400 dark:via-teal-300 dark:to-emerald-400 dark:drop-shadow-[0_0_35px_rgba(6,182,212,0.25)]">
              再交给模型。
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-400">
            Token Paper 提供极速、无需登录的专业 AI 文本测量工具。计算
            Token、拆分长提示词、检查上下文窗口，每一步都在浏览器透明呈现。
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <HoverPrefetchLink
              className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-cyan-500 px-6 text-sm font-semibold text-slate-950 shadow-sm transition-all hover:bg-cyan-400 hover:shadow dark:shadow-[0_0_25px_rgba(6,182,212,0.4)] dark:hover:shadow-[0_0_35px_rgba(6,182,212,0.6)] active:scale-[0.98]"
              href="/tokenizer"
            >
              <Cpu aria-hidden className="size-4" />
              开始分词
              <ArrowRight aria-hidden className="size-4" />
            </HoverPrefetchLink>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-800 shadow-sm backdrop-blur-md transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:border-white/30 dark:hover:bg-white/[0.08]"
              href="/about"
            >
              了解项目机制
            </Link>
          </div>
        </div>

        {/* Hero Cyber Terminal Console */}
        <div className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop-blur-xl ring-1 ring-slate-900/5 sm:p-7 dark:border-white/10 dark:bg-[#0d121c]/90 dark:shadow-2xl dark:ring-white/5">
          <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/5 to-transparent rounded-2xl pointer-events-none" />

          {/* Terminal Titlebar */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 text-xs dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-rose-500/60" />
              <span className="size-2.5 rounded-full bg-amber-500/60" />
              <span className="size-2.5 rounded-full bg-emerald-500/60" />
              <span className="ml-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                TELEMETRY {'//'} o200k_base
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              <ShieldCheck aria-hidden className="size-3.5" />
              <span>WASM ONLINE</span>
            </div>
          </div>

          {/* Sample Text Banner */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-700 dark:border-white/[0.06] dark:bg-[#070a10] dark:text-slate-300">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-2">
              <span>INPUT_STRING:</span>
              <span className="text-cyan-600 dark:text-cyan-400/80">4 TOKENS DETECTED</span>
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">“把提示词算清楚”</p>
          </div>

          {/* Laser Ruler */}
          <div
            aria-hidden
            className="token-ruler my-5 h-2.5 rounded-sm border-y border-cyan-500/20 opacity-70"
          />

          {/* 4 Glowing Token Chips */}
          <div className="grid grid-cols-4 gap-2 font-mono text-xs tabular-nums">
            {[
              { id: 4749, label: '把' },
              { id: 20837, label: '提示' },
              { id: 81463, label: '词' },
              { id: 22911, label: '算清楚' }
            ].map((item) => (
              <div
                key={item.id}
                className="group flex flex-col items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-50/80 px-2 py-3 transition-all hover:border-cyan-500 hover:bg-cyan-100 hover:shadow-sm dark:border-cyan-500/20 dark:bg-cyan-950/20 dark:hover:border-cyan-400 dark:hover:bg-cyan-950/40 dark:hover:shadow-[0_0_15px_rgba(6,182,212,0.2)]"
              >
                <span className="text-[11px] text-slate-600 group-hover:text-cyan-800 dark:text-slate-400 dark:group-hover:text-cyan-200">
                  {item.label}
                </span>
                <span className="mt-1 font-bold text-cyan-700 text-xs dark:text-cyan-300">
                  {item.id}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between text-[11px] text-slate-500 font-mono">
            <span>BYTE_ENCODING: UTF-8</span>
            <span className="text-slate-600 dark:text-slate-400">零网络开销 · 纯本地内核</span>
          </div>
        </div>
      </section>

      {/* 3 Pillars Section */}
      <section className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: '免登录直接用',
              text: '核心工具不设账号体系或订阅限制，打开浏览器随时使用。',
              tag: 'OPEN UTILITY',
              icon: Sparkles
            },
            {
              title: '浏览器本地优先',
              text: 'GPT 与 DeepSeek 分词通过 WebAssembly 在本地极速运算，文本不离机。',
              tag: 'ZERO LEAK',
              icon: ShieldCheck
            },
            {
              title: '计算依据全公开',
              text: '明确标注文档词表来源与算法机制，拒绝黑盒模糊估算。',
              tag: 'TRANSPARENT',
              icon: Terminal
            }
          ].map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm backdrop-blur-md transition-all hover:border-slate-300 hover:shadow hover:bg-slate-50/50 dark:border-white/[0.08] dark:bg-[#0d121c]/70 dark:hover:border-white/20 dark:hover:bg-[#111726]/80"
              >
                <div className="flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 shadow-sm dark:text-cyan-400 dark:shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                    <Icon aria-hidden className="size-5" />
                  </div>
                  <span className="font-mono text-[10px] text-cyan-600 font-semibold tracking-wider dark:text-cyan-400/80">
                    {item.tag}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.text}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Tools Directory Section */}
      <section className="mx-auto max-w-[1120px] px-5 py-24 sm:px-8 sm:py-32">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-8 dark:border-white/[0.08]">
          <div>
            <span className="font-mono text-xs font-semibold text-cyan-600 uppercase tracking-wider dark:text-cyan-400">
              TOOLS DIRECTORY
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              选择针对性的测量工具
            </h2>
          </div>
          <p className="max-w-md text-xs sm:text-sm text-slate-600 leading-relaxed dark:text-slate-400">
            专为写长 Prompt 与对接大模型 API 设计，在正式调用前解决所有长度与边界问题。
          </p>
        </div>

        <div className="mt-8 grid gap-4">
          {tools.map((tool) => {
            const Icon = tool.icon
            return (
              <HoverPrefetchLink
                key={tool.href}
                href={tool.href}
                className="group relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 backdrop-blur-md transition-all duration-200 hover:border-cyan-500/40 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d121c]/70 dark:hover:border-cyan-500/40 dark:hover:bg-[#111726] dark:hover:shadow-[0_0_30px_rgba(6,182,212,0.12)]"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start sm:items-center gap-4">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-cyan-600 transition-colors group-hover:border-cyan-500/40 group-hover:bg-cyan-500/10 group-hover:shadow-sm dark:border-white/10 dark:bg-white/[0.03] dark:text-cyan-400 dark:group-hover:border-cyan-500/40 dark:group-hover:bg-cyan-500/10 dark:group-hover:shadow-[0_0_15px_rgba(6,182,212,0.2)]">
                      <Icon aria-hidden className="size-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="text-xl font-bold text-slate-900 group-hover:text-cyan-600 transition-colors dark:text-white dark:group-hover:text-cyan-300">
                          {tool.title}
                        </h3>
                        <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-700 dark:text-cyan-300">
                          {tool.tag}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed dark:text-slate-400">
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-2 sm:pt-0 sm:justify-end">
                    <span className="font-mono text-xs text-slate-500">{tool.meta}</span>
                    <div className="flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 group-hover:border-cyan-500/40 group-hover:text-cyan-600 group-hover:translate-x-1 transition-all dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400 dark:group-hover:text-cyan-400">
                      <ArrowRight aria-hidden className="size-4" />
                    </div>
                  </div>
                </div>
              </HoverPrefetchLink>
            )
          })}
        </div>
      </section>

      {/* Bottom Mission Notice */}
      <section className="mx-auto max-w-[1120px] px-5 pb-16 sm:px-8 sm:pb-24">
        <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-50/80 via-white to-emerald-50/80 p-7 sm:p-9 shadow-sm backdrop-blur-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 dark:border-cyan-500/20 dark:bg-gradient-to-r dark:from-cyan-950/30 dark:via-[#0d121c] dark:to-emerald-950/20 dark:shadow-[0_0_40px_rgba(6,182,212,0.08)]">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">清晰透明，没有黑盒</h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed dark:text-slate-400">
              深入了解本站如何利用本地 WASM 运行官方 BPE 词表与代理调用策略。
            </p>
          </div>
          <Link
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-5 text-sm font-semibold text-cyan-700 hover:bg-cyan-500/20 hover:border-cyan-500/60 shadow-sm transition-all active:scale-[0.98] dark:text-cyan-300 dark:shadow-[0_0_20px_rgba(6,182,212,0.15)]"
            href="/about"
          >
            阅读架构说明
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  )
}
