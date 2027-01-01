import { CompareTool } from '@/components/compare-tool'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/compare')

export default function ComparePage() {
  return (
    <main className="relative overflow-hidden pb-16 sm:pb-24">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 size-[640px] rounded-full bg-cyan-500/10 blur-[130px]"
      />
      <section className="relative mx-auto max-w-[1120px] px-5 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12">
        <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
          MULTI-MODEL BENCHMARK {'//'} COST ESTIMATOR
        </span>
        <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.15]">
          多模型 Token 对比与 API 费用估算
        </h1>
        <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
          一次输入同时对比 GPT-6、DeepSeek、Qwen、GLM、Kimi
          的本地分词效率与预估账单，所有单价与汇率均可按实际合同价随时调整。
        </p>
      </section>
      <section className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
        <CompareTool />
      </section>
    </main>
  )
}
