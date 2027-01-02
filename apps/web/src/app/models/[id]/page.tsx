import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { initialModels } from '@/lib/models-data'
import {
  calculateAgentSessionBill,
  calculateApiBill,
  getPriceRecord,
  PRICING_CATALOG_VERSION
} from '@/lib/pricing'
import { site } from '@/lib/site'

export function generateStaticParams() {
  return initialModels.map((m) => ({ id: m.id }))
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const model = initialModels.find((m) => m.id === id)
  if (!model) return { title: '模型未找到' }
  const title = `${model.label} 上下文窗口、分词器与 API 定价`
  const description = `${model.label}（${model.id}）上下文上限 ${model.contextWindow.toLocaleString('zh-CN')} Token，查看官方分层 API 单价、缓存读取价与 10 轮 Agent 成本估算。`
  return {
    title,
    description,
    alternates: { canonical: `/models/${model.id}` },
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: site.name,
      title,
      description,
      url: `/models/${model.id}`
    }
  }
}

function fmtUsd(v: number | null): string {
  if (v === null) return '待核实'
  if (v === 0) return '$0'
  if (v < 0.001) return `$${v.toFixed(5)}`
  if (v < 1) return `$${v.toFixed(4)}`
  return `$${v.toFixed(2)}`
}

export default async function ModelDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const model = initialModels.find((m) => m.id === id)
  if (!model) notFound()

  const record = getPriceRecord(model.id)
  const shortQa = calculateApiBill(record, {
    totalInputTokens: 2_000,
    cachedReadTokens: 0,
    outputTokens: 500,
    requestsPerDay: 1000,
    days: 1,
    contextWindow: model.contextWindow,
    maxOutput: model.maxOutput
  })
  const longDoc = calculateApiBill(record, {
    totalInputTokens: Math.min(100_000, model.contextWindow - 2_000),
    cachedReadTokens: 0,
    outputTokens: 1_500,
    requestsPerDay: 100,
    days: 1,
    contextWindow: model.contextWindow,
    maxOutput: model.maxOutput
  })
  const codingAgent = calculateAgentSessionBill(record, {
    systemAndToolsTokens: 6_000,
    userTurnTokens: 600,
    toolResultGrowthPerTurn: 1_800,
    visibleOutputTokens: 800,
    reasoningMultiplier: 1.5,
    turns: 10,
    promptCacheEnabled: true,
    cacheHitRatio: 0.9,
    runsCount: 1000,
    contextWindow: model.contextWindow,
    maxOutput: model.maxOutput
  })

  return (
    <main className="mx-auto w-[min(1000px,calc(100%_-_40px))] py-10 space-y-6 max-md:w-[min(680px,calc(100%_-_28px))]">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
        <Link href="/models" className="hover:text-cyan-600 dark:hover:text-cyan-400">
          模型目录
        </Link>
        <span>/</span>
        <span>{model.providerLabel}</span>
        <span>/</span>
        <span className="text-slate-900 dark:text-white">{model.id}</span>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-white/10 dark:bg-[#0c101a]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{model.label}</h1>
            <p className="mt-1 font-mono text-xs text-slate-500">
              Model ID: {model.id} · {model.providerLabel} · 价表版本 {PRICING_CATALOG_VERSION}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/tokenizer?model=${encodeURIComponent(model.id)}`}
              className="inline-flex min-h-9 items-center rounded-lg bg-cyan-600 px-3.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              在线计算 Token
            </Link>
            <Link
              href={`/compare?m=${encodeURIComponent(model.id)}`}
              className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 px-3.5 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-white/15 dark:text-slate-200"
            >
              加入多模型计费对比
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070a10]">
            <div className="text-[11px] text-slate-500">上下文窗口</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
              {model.contextWindow.toLocaleString('zh-CN')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070a10]">
            <div className="text-[11px] text-slate-500">最大输出</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
              {model.maxOutput ? model.maxOutput.toLocaleString('zh-CN') : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070a10]">
            <div className="text-[11px] text-slate-500">分词方式</div>
            <div className="mt-1 font-mono text-xs font-semibold text-slate-900 dark:text-white">
              {model.tokenizerLabel}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070a10]">
            <div className="text-[11px] text-slate-500">官方单价状态</div>
            <div className="mt-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {record.verified ? `已核验 (${record.verifiedAt})` : '待核实（支持自定义）'}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-white/10 dark:bg-[#0c101a]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            官方分层 API 单价（USD / 1M Tokens）
          </h2>
          {record.sourceUrl && (
            <a
              href={record.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs text-cyan-700 hover:underline dark:text-cyan-400"
            >
              官方价格来源 ↗
            </a>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-white/10">
                <th className="py-2 pr-4">计费档位</th>
                <th className="py-2 pr-4">输入</th>
                <th className="py-2 pr-4">缓存读取</th>
                <th className="py-2">输出（含思考）</th>
              </tr>
            </thead>
            <tbody>
              {record.tiers.map((tier) => (
                <tr key={tier.label} className="border-b border-slate-100 dark:border-white/5">
                  <td className="py-2.5 pr-4 text-slate-900 dark:text-white">{tier.label}</td>
                  <td className="py-2.5 pr-4">
                    {tier.inputRate !== null ? `$${tier.inputRate}` : '待核实'}
                  </td>
                  <td className="py-2.5 pr-4">
                    {tier.cacheReadRate !== null ? `$${tier.cacheReadRate}` : '待核实'}
                  </td>
                  <td className="py-2.5">
                    {tier.outputRate !== null ? `$${tier.outputRate}` : '待核实'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {record.note && <p className="text-xs text-slate-500 dark:text-slate-400">{record.note}</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-white/10 dark:bg-[#0c101a]">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">典型工作负载成本参考</h2>
        <div className="grid gap-3 sm:grid-cols-3 font-mono text-xs">
          <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-white/10">
            <div className="text-slate-500">1,000 次常规问答（2K 入 / 500 出）</div>
            <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
              {fmtUsd(shortQa.monthly.total)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-white/10">
            <div className="text-slate-500">100 次 100K 长文档摘要</div>
            <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
              {fmtUsd(longDoc.monthly.total)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-white/10">
            <div className="text-slate-500">1,000 次 10 轮 Coding Agent（90% 缓存）</div>
            <div className="mt-1.5 text-lg font-bold text-cyan-700 dark:text-cyan-400">
              {fmtUsd(codingAgent.batchRunsUsd)}
            </div>
            {codingAgent.cacheSavingsPct !== null && codingAgent.cacheSavingsPct > 0 && (
              <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                开启缓存省 {codingAgent.cacheSavingsPct}% · 思考占 {codingAgent.reasoningSharePct}%
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
