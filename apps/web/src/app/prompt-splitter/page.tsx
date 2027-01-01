import { PromptSplitter } from '@/components/prompt-splitter'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/prompt-splitter')

export default function PromptSplitterPage() {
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
          PROMPT SLICING {'//'} TOKEN_CHUNKING
        </span>
        <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.15]">
          把长提示词拆成模型装得下的部分。
        </h1>
        <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
          使用与首页相同的本地分词器，在不打乱正文顺序的前提下生成可复制分块。Gemini
          依赖远程接口，不参与逐段拆分。
        </p>
      </section>

      {/* Splitter Workbench */}
      <section className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
        <PromptSplitter />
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
                提示词是怎样被安全拆开的？
              </h2>
            </div>
            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              <p>
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  可以把它想成装箱：
                </strong>
                每个箱子都有 Token 容量，工具尽量在段落或句子结束处封箱，而不是从一句话中间硬切开。
              </p>
              <p>
                它先用所选模型的本地分词器反复计数，再从自然边界向更细的边界逐级回退，所以每一块都能在保持原文顺序的同时满足上限。
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              [
                '01',
                '先计算预留',
                '从每块上限中扣除重复附加指令占用的 Token，得到正文真正可以使用的空间。'
              ],
              [
                '02',
                '优先保留语义',
                '依次尝试段落、句末标点和空白边界；只有找不到合适位置时，才按完整 Unicode 字符切分。'
              ],
              [
                '03',
                '逐块复核',
                '为每一块追加指令后重新计数，显示实际 Token 数，再提供独立复制操作。'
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

          <div className="mt-8 rounded-xl border border-cyan-500/30 bg-cyan-50/50 p-4 text-xs sm:text-sm leading-relaxed text-slate-700 dark:bg-cyan-950/20 dark:text-slate-300">
            <p>
              <strong className="font-semibold text-cyan-700 dark:text-cyan-300">理解边界：</strong>
              这是客户端的文本拆分策略，不是模型厂商提供的“语义分段”能力。它只保证原始文本与附加指令不超过设定值；系统消息、聊天模板和平台特殊
              Token 仍需另外预留。
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
