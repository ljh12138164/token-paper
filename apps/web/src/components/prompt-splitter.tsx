'use client'

import { Check, Copy, LoaderCircle, Scissors } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ModelSelect } from '@/components/model-select'
import { Button } from '@/components/ui/button'
import { defaultModel, type ModelId, useCatalog } from '@/lib/models'
import { type PromptChunk, splitPrompt } from '@/lib/prompt-splitter'
import { countLocalTokens } from '@/lib/tokenizers'

const samplePrompt =
  '请阅读下面的材料并提炼核心观点。\n\n先列出事实，再分析其中的因果关系，最后给出可以执行的建议。'

export function PromptSplitter() {
  const [modelId, setModelId] = useState<ModelId>(defaultModel)
  const [text, setText] = useState(samplePrompt)
  const [maxTokens, setMaxTokens] = useState(2_000)
  const [instruction, setInstruction] = useState('请确认收到本段内容，并等待下一段。')
  const [chunks, setChunks] = useState<PromptChunk[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<number>()
  const sequence = useRef(0)
  const { model, models, updated } = useCatalog(modelId)

  useEffect(() => {
    sequence.current += 1
    setChunks([])
    setError('')
    setLoading(false)
  }, [instruction, maxTokens, modelId, text])

  async function buildChunks() {
    const tokenizer = model.tokenizer
    if (!tokenizer || !text) return
    const request = ++sequence.current
    setLoading(true)
    setError('')
    try {
      const result = await splitPrompt(
        text,
        maxTokens,
        instruction,
        async (value) => (await countLocalTokens(tokenizer, value)).count
      )
      if (sequence.current !== request) return
      setChunks(result)
    } catch (cause) {
      if (sequence.current !== request) return
      setError(cause instanceof Error ? cause.message : '无法完成分块')
      setChunks([])
    } finally {
      if (sequence.current === request) setLoading(false)
    }
  }

  async function copyChunk(chunk: PromptChunk, index: number) {
    await navigator.clipboard.writeText(chunk.content)
    setCopied(index)
    window.setTimeout(() => setCopied(undefined), 1_500)
  }

  return (
    <div className="relative rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-2xl ring-1 ring-slate-900/5 dark:border-white/10 dark:bg-[#0c101a]/95 dark:shadow-2xl dark:ring-white/5 overflow-hidden">
      {/* Top Configuration Strip */}
      <div className="grid gap-5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#090d16]/80 px-5 py-4 sm:grid-cols-2 sm:px-7">
        <ModelSelect
          models={models}
          updated={updated}
          value={modelId}
          onValueChange={setModelId}
          localOnly
        />
        <div>
          <label
            htmlFor="chunk-size"
            className="mb-1.5 block text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            每块上限（建议 2,000–8,000 TOKENS）
          </label>
          <input
            id="chunk-size"
            type="number"
            min={200}
            step={100}
            value={maxTokens}
            onChange={(event) => setMaxTokens(Number(event.target.value))}
            className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm tabular-nums font-mono text-cyan-600 outline-none transition-all hover:border-cyan-500/40 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 dark:border-white/10 dark:bg-[#070a10] dark:text-cyan-300"
          />
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid lg:grid-cols-2">
        {/* Left Column: Input and Parameters */}
        <div className="border-b border-slate-200 dark:border-white/[0.08] lg:border-b-0 lg:border-r">
          <label htmlFor="splitter-input" className="sr-only">
            要分块的提示词
          </label>
          <textarea
            id="splitter-input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="粘贴要拆分的长提示词……"
            className="min-h-80 w-full resize-y bg-transparent px-5 py-5 text-sm sm:text-base leading-relaxed text-slate-800 outline-none placeholder:text-slate-400 focus:ring-1 focus:ring-cyan-500/40 sm:px-7 font-mono dark:text-slate-200 dark:placeholder:text-slate-600"
          />

          <div className="border-t border-slate-200 bg-slate-50/50 dark:border-white/[0.08] dark:bg-white/[0.015] px-5 py-4 sm:px-7">
            <label
              htmlFor="chunk-instruction"
              className="mb-1.5 block text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              每块末尾附加指令（可选）
            </label>
            <input
              id="chunk-instruction"
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              placeholder="例如：请确认收到本段内容，并等待下一段。"
              className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm text-slate-800 outline-none transition-all hover:border-cyan-500/40 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 dark:border-white/10 dark:bg-[#070a10] dark:text-slate-200"
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 sm:px-7 dark:border-white/[0.08] dark:bg-[#090d16]/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              按段落、句末与空白依次回退；DeepSeek 词表仅在点击后加载。
            </p>
            <Button onClick={buildChunks} disabled={loading || !text || maxTokens < 200}>
              {loading ? (
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
              ) : (
                <Scissors aria-hidden className="size-4" />
              )}
              生成分块
            </Button>
          </div>

          {error && (
            <p
              role="alert"
              className="m-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-600 dark:text-rose-300 sm:mx-7"
            >
              {error}
            </p>
          )}
        </div>

        {/* Right Column: Chunks View */}
        <div
          aria-live="polite"
          className="min-h-96 bg-slate-50/60 dark:bg-[#070a10]/60 flex flex-col"
        >
          {chunks.length === 0 ? (
            <div className="flex flex-1 min-h-96 items-center justify-center px-8 text-center text-xs sm:text-sm leading-relaxed text-slate-400 dark:text-slate-500 font-mono">
              SET TOKEN CEILING & CLICK "生成分块" TO INSPECT CHUNKS
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/[0.08] overflow-y-auto max-h-[640px]">
              {chunks.map((chunk, index) => (
                <article
                  key={index}
                  className="p-5 sm:p-7 transition-colors hover:bg-slate-100/50 dark:hover:bg-white/[0.02]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                        CHUNK #{index + 1} / {chunks.length}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {chunk.tokens.toLocaleString('zh-CN')} TOKENS
                      </span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`复制第 ${index + 1} 块`}
                      onClick={() => copyChunk(chunk, index)}
                      className="size-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-cyan-500/40 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:text-cyan-300"
                    >
                      {copied === index ? (
                        <Check
                          aria-hidden
                          className="size-3.5 text-emerald-500 dark:text-emerald-400"
                        />
                      ) : (
                        <Copy aria-hidden className="size-3.5" />
                      )}
                    </Button>
                  </div>
                  <pre className="mt-3.5 max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-100/80 p-4 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-800 dark:border-white/[0.06] dark:bg-[#05070c] dark:text-slate-300">
                    {chunk.content}
                  </pre>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
