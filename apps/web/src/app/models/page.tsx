import type { Metadata } from 'next'
import Link from 'next/link'
import { initialModels } from '@/lib/models-data'
import { getPriceRecord, PRICING_CATALOG_VERSION } from '@/lib/pricing'
import { site } from '@/lib/site'

export const metadata: Metadata = {
  title: 'AI 模型上下文窗口与 API 定价目录',
  description:
    '一览 GPT-6、Claude 5.6、Gemini 4/3.x、DeepSeek V4、Qwen、GLM 与 Kimi 的上下文窗口、最大输出、分词器与官方分层单价。',
  alternates: { canonical: '/models' },
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    siteName: site.name,
    title: 'AI 模型上下文窗口与 API 定价目录',
    description:
      '一览 GPT-6、Claude 5.6、Gemini 4/3.x、DeepSeek V4、Qwen、GLM 与 Kimi 的上下文窗口、最大输出、分词器与官方分层单价。',
    url: '/models'
  }
}

export default function ModelsIndexPage() {
  const activeModels = initialModels.filter((m) => !m.label.includes('· 历史'))
  return (
    <main className="mx-auto w-[min(1120px,calc(100%_-_40px))] py-10 space-y-6 max-md:w-[min(680px,calc(100%_-_28px))]">
      <div className="space-y-2 border-b border-slate-200 pb-5 dark:border-white/10">
        <p className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
          Pricing Catalog · {PRICING_CATALOG_VERSION}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI 模型上下文与 API 定价目录
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          点击任意模型查看详细分层计费表、10 轮 Agent 缓存成本测算，或一键跳转本地分词与多模型比价。
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {activeModels.map((m) => {
          const rec = getPriceRecord(m.id)
          const t0 = rec.tiers[0]
          return (
            <Link
              key={m.id}
              href={`/models/${m.id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-cyan-500/50 dark:border-white/10 dark:bg-[#0c101a]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-slate-500">{m.providerLabel}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-mono ${
                    rec.verified
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                  }`}
                >
                  {rec.verified ? '官价已核验' : '自定义单价'}
                </span>
              </div>
              <h2 className="mt-1.5 text-base font-bold text-slate-900 group-hover:text-cyan-600 dark:text-white dark:group-hover:text-cyan-400">
                {m.label}
              </h2>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500">{m.id}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-slate-600 dark:text-slate-300">
                <span>上下文 {(m.contextWindow / 1000).toFixed(0)}K</span>
                {m.maxOutput ? <span>输出 {(m.maxOutput / 1000).toFixed(0)}K</span> : null}
              </div>
              <div className="mt-2 font-mono text-xs text-slate-700 dark:text-slate-200">
                {t0.inputRate !== null && t0.outputRate !== null
                  ? `$${t0.inputRate} / $${t0.outputRate} per 1M`
                  : '待核实 / 支持本机假设单价'}
              </div>
            </Link>
          )
        })}
      </div>
    </main>
  )
}
