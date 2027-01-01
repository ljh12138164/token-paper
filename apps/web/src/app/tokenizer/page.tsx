import { Braces, Calculator, CircleDollarSign, type Split } from 'lucide-react'
import { TokenizerWorkbench } from '@/components/tokenizer-workbench'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/tokenizer')

const steps = [
  {
    index: '01',
    title: '预切分与规范化',
    text: '分词器按 Unicode 与空格、换行和特殊标点规则，把连续文本划分为最初的原始片段。'
  },
  {
    index: '02',
    title: '词表贪心匹配',
    text: 'BPE 或 Unigram 算法将片段在模型训练确定的词表中检索拼凑，常用词与汉字块会整合成单个词元。'
  },
  {
    index: '03',
    title: '映射整数 ID',
    text: '每个词表项对应一个固定的数字编号。模型底层只接收这串数字，其长度即为实际消耗的 Token 数。'
  }
]

export default function TokenizerPage() {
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
          TOKEN ENGINE {'//'} MULTI-MODEL COMPARISON
        </span>
        <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.15]">
          同一段文字，在不同模型里有多长？
        </h1>
        <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
          选择 GPT、DeepSeek 或 Gemini，查看输入 Token 数、词表切片与计算位置。GPT 与 DeepSeek
          在本地运行 WASM，Gemini 仅在点击后安全请求 Google 官方接口。
        </p>
      </section>

      {/* Main Workbench */}
      <section className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
        <TokenizerWorkbench />
      </section>

      {/* Theory & Explanation (Dual theme architectural layout) */}
      <section className="relative mx-auto mt-16 max-w-[1120px] px-5 sm:mt-20 sm:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-6 sm:p-9 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#0d121c]/70 dark:shadow-2xl">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
            <div>
              <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                CORE PRINCIPLES
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                为什么不能拿汉字或字符数直接估算？
              </h2>
              <div className="mt-4 space-y-3 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                <p>
                  大语言模型处理的并非人类视觉上的汉字或英文单词，而是一组离散的整数编号。分词器的任务就是把文字切成它认识的最小单元。中英文混排、代码缩进、甚至多敲一个空格，切出来的碎片数量都有可能天差地别。
                </p>
                <p>
                  每家模型的词表大小与编码规则各不相同，所谓“1 个汉字约等于 1.5 个
                  Token”只是粗略经验，遇到长文本或者编程代码时会有不可忽视的偏差。
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-white/[0.08]">
                <p className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-4">
                  发送前测算的三大价值
                </p>
                <div className="space-y-3">
                  {[
                    [
                      Braces,
                      '预防上下文超限',
                      '长文本直接发送易超出窗口上限，提前算好可避免内容被模型静默截断。'
                    ],
                    [
                      CircleDollarSign,
                      '把控调用成本',
                      '调用商业 API 前算出输入侧 Token，避免产生非预期的高昂账单。'
                    ],
                    [
                      Calculator,
                      '跨模型词表对比',
                      '直观查看同一段文字在不同模型词表下的切分效率差异与编码特性。'
                    ]
                  ].map(([Icon, title, text]) => {
                    const ItemIcon = Icon as typeof Split
                    return (
                      <div
                        key={String(title)}
                        className="flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400"
                      >
                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 mt-0.5">
                          <ItemIcon aria-hidden className="size-3.5" />
                        </div>
                        <div>
                          <strong className="font-semibold text-slate-800 dark:text-slate-200">
                            {String(title)}：
                          </strong>
                          <span>{String(text)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-5 sm:p-6 flex flex-col justify-between dark:border-white/10 dark:bg-[#070a10]/80">
              <div>
                <p className="text-xs font-mono font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider mb-4">
                  分词器流水线的三阶段
                </p>
                <div className="space-y-4">
                  {steps.map((step) => (
                    <div key={step.index} className="flex gap-3.5">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 font-mono text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                        {step.index}
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {step.text}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>SPEC REFERENCES</span>
                <div className="flex items-center gap-3">
                  <a
                    className="text-slate-600 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-400 transition-colors"
                    href="https://huggingface.co/docs/tokenizers/main/api/tokenizer"
                    target="_blank"
                    rel="noreferrer"
                  >
                    HF Tokenizers ↗
                  </a>
                  <span>·</span>
                  <a
                    className="text-slate-600 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-400 transition-colors"
                    href="https://github.com/openai/tiktoken"
                    target="_blank"
                    rel="noreferrer"
                  >
                    tiktoken ↗
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
