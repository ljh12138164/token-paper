import { ContextWindowTool } from '@/components/context-window-tool'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/context-window')

export default function ContextWindowPage() {
  return (
    <main className="relative overflow-hidden pb-16 sm:pb-24">
      {/* Background Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 size-[640px] rounded-full bg-cyan-500/10 blur-[130px]"
      />

      {/* Header Section */}
      <section className="relative mx-auto max-w-[1120px] px-5 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12">
        <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
          CONTEXT HORIZON {'//'} CAPACITY_MONITOR
        </span>
        <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.15]">
          知道提示词离模型边界还有多远。
        </h1>
        <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
          选择具体子模型后，用官方公布的上下文窗口和最大输出值检查占用。模型共享分词器时，计数相同，但容量仍可能不同。
        </p>
      </section>

      {/* Main Tool */}
      <section className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
        <ContextWindowTool />
      </section>

      {/* Theory & Mechanism */}
      <section className="relative mx-auto mt-16 max-w-[1120px] px-5 sm:mt-20 sm:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-6 sm:p-9 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#0d121c]/70 dark:shadow-2xl">
          <div className="grid gap-8 border-b border-slate-200 dark:border-white/[0.08] pb-10 lg:grid-cols-2">
            <div>
              <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                CORE PRINCIPLES
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                上下文窗口到底限制了什么？
              </h2>
            </div>
            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              <p>
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  可以把它想成一张固定长度的纸：
                </strong>
                系统指令、历史消息、当前输入和模型输出都要写在同一张纸上，输入占得越多，留给输出的位置就越少。
              </p>
              <p>
                最基本的关系是：剩余空间 = 上下文窗口 - 输入
                Token。本页还会检查剩余空间能否容纳该模型登记的最大输出。
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              [
                '01',
                '确定输入量',
                'GPT 与 DeepSeek 使用浏览器本地分词器；Gemini 在点击后使用 Google 官方计数接口。'
              ],
              [
                '02',
                '计算窗口占用',
                '占用比例等于输入 Token 除以上下文窗口。超过 100% 就表示请求无法完整放入。'
              ],
              [
                '03',
                '检查输出余量',
                '如果模型登记了最大输出，还要从窗口中预留这部分容量；未登记时工具会明确标为未知。'
              ]
            ].map(([index, title, text]) => (
              <article
                key={index}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 p-5 sm:p-6 hover:border-cyan-500/40 dark:border-white/[0.06] dark:bg-[#090d16]/80 dark:hover:border-cyan-500/30 transition-colors"
              >
                <div>
                  <span className="font-mono text-2xl font-bold text-cyan-600 dark:text-cyan-400/80">
                    {index}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {text}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-8 grid gap-4 rounded-xl border border-cyan-500/30 bg-cyan-50/50 p-4 text-xs sm:text-sm leading-relaxed text-slate-700 dark:bg-cyan-950/20 dark:text-slate-300 lg:grid-cols-[1.2fr_.8fr]">
            <p>
              <strong className="font-semibold text-cyan-700 dark:text-cyan-300">理解边界：</strong>
              容量来自项目登记的公开模型资料，预览模型和平台限制可能变化；正式调用前仍应以供应商当前文档与
              API 返回为准。
            </p>
            <p className="lg:text-right">
              延伸阅读：
              <a
                className="font-semibold text-cyan-600 dark:text-cyan-400 underline decoration-cyan-500/40 underline-offset-4 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors"
                href="https://ai.google.dev/gemini-api/docs/tokens?hl=zh-cn"
                target="_blank"
                rel="noreferrer"
              >
                Gemini Token 与上下文窗口
              </a>
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
