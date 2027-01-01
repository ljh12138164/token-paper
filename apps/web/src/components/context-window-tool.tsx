'use client'

import { ArrowRight, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ModelSelect } from '@/components/model-select'
import { TurnstileWidget, turnstileSiteKey } from '@/components/turnstile-widget'
import { Button } from '@/components/ui/button'
import { defaultModel, type ModelId, useCatalog } from '@/lib/models'
import { countRemoteTokens, type RemoteProvider } from '@/lib/provider-api'
import { countLocalTokens } from '@/lib/tokenizers'

type InputMode = 'text' | 'manual'

export function ContextWindowTool() {
  const [modelId, setModelId] = useState<ModelId>(defaultModel)
  const [inputMode, setInputMode] = useState<InputMode>('text')
  const [text, setText] = useState('把准备发送给模型的文本粘贴到这里。')
  const [manualCount, setManualCount] = useState(10_000)
  const [textCount, setTextCount] = useState<number>()
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>()
  const [turnstileReset, setTurnstileReset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const { model, models, updated } = useCatalog(modelId)

  useEffect(() => {
    sequence.current += 1
    setTextCount(undefined)
    setError('')
    setLoading(false)
  }, [modelId])

  useEffect(() => {
    if (inputMode !== 'text' || model.mode !== 'local' || !model.tokenizer) return
    const request = ++sequence.current
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        if (!model.tokenizer) return
        const result = await countLocalTokens(model.tokenizer, text)
        if (sequence.current === request) setTextCount(result.count)
      } catch (cause) {
        if (sequence.current === request)
          setError(cause instanceof Error ? cause.message : '本地分词器加载失败')
      } finally {
        if (sequence.current === request) setLoading(false)
      }
    }, 240)
    return () => window.clearTimeout(timer)
  }, [inputMode, model.mode, model.tokenizer, modelId, text])

  async function countRemote() {
    const request = ++sequence.current
    setLoading(true)
    setError('')
    try {
      const result = await countRemoteTokens(
        model.provider as RemoteProvider,
        model.id,
        text,
        undefined,
        turnstileToken
      )
      if (sequence.current === request) setTextCount(result.inputTokens)
    } catch (cause) {
      if (sequence.current === request)
        setError(
          cause instanceof Error ? cause.message : `${model.providerLabel} 官方计数服务暂不可用`
        )
    } finally {
      if (sequence.current === request) setLoading(false)
      if (turnstileSiteKey) setTurnstileReset((n) => n + 1)
    }
  }

  const count = inputMode === 'manual' ? Math.max(0, manualCount || 0) : textCount
  const remaining =
    count === undefined
      ? undefined
      : Math.min(model.contextWindow, model.maxInput ?? Infinity) - count
  const percentage = count === undefined ? 0 : (count / model.contextWindow) * 100
  const promptBudget =
    model.maxOutput === undefined
      ? undefined
      : model.id.startsWith('gemini-3')
        ? model.contextWindow
        : Math.min(model.maxInput ?? Infinity, model.contextWindow - model.maxOutput)
  const fitsWithOutput =
    count === undefined || promptBudget === undefined ? undefined : count <= promptBudget

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-2xl ring-1 ring-slate-900/5 dark:border-white/10 dark:bg-[#0c101a]/95 dark:shadow-[0_0_50px_rgba(0,0,0,0.6)] dark:ring-0 overflow-hidden">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#090d16]/80 px-5 py-4 sm:px-7">
        <ModelSelect models={models} updated={updated} value={modelId} onValueChange={setModelId} />
        <div
          className="flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#070a12]"
          role="group"
          aria-label="输入方式"
        >
          {(['text', 'manual'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={inputMode === mode}
              onClick={() => setInputMode(mode)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-all ${
                inputMode === mode
                  ? 'bg-white text-cyan-700 shadow-sm border border-slate-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30 dark:shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {mode === 'text' ? '粘贴文本' : '手动输入 Token'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1.1fr_.9fr]">
        {/* Input Column */}
        <div className="flex flex-col justify-between border-b border-slate-200 dark:border-white/[0.08] lg:border-b-0 lg:border-r">
          {inputMode === 'text' ? (
            <>
              <label htmlFor="context-text" className="sr-only">
                待检查文本
              </label>
              <textarea
                id="context-text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                className="min-h-80 w-full resize-y bg-transparent px-5 py-5 text-sm sm:text-base leading-relaxed text-slate-800 placeholder-slate-400 outline-none focus-visible:ring-1 focus-visible:ring-cyan-500/50 sm:px-7 font-sans dark:text-slate-100 dark:placeholder-slate-600"
              />
              <div className="flex min-h-14 items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/50 px-5 py-3 sm:px-7 dark:border-white/[0.08] dark:bg-[#080c14]/50">
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {model.mode === 'local'
                    ? '● LOCAL_WASM // 浏览器端实时计数'
                    : `⚡ CLOUD_API // ${model.providerLabel} 官方计数服务`}
                </p>
                {model.mode === 'official-api' && (
                  <Button
                    onClick={countRemote}
                    disabled={loading || !text || Boolean(turnstileSiteKey && !turnstileToken)}
                  >
                    {loading && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
                    计算占用
                  </Button>
                )}
              </div>
              {model.mode === 'official-api' && turnstileSiteKey && (
                <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-2 sm:px-7 dark:border-white/[0.08] dark:bg-[#080c14]/50">
                  <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />
                </div>
              )}
            </>
          ) : (
            <div className="flex min-h-96 flex-col justify-center px-6 py-12 sm:px-12">
              <label
                htmlFor="manual-token-count"
                className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400"
              >
                INPUT {'//'} 已知 TOKEN 数
              </label>
              <input
                id="manual-token-count"
                type="number"
                min={0}
                value={manualCount}
                onChange={(event) => setManualCount(Number(event.target.value))}
                className="mt-3 w-full border-b border-slate-200 bg-transparent py-2 font-mono text-5xl font-bold tracking-tight text-cyan-600 tabular-nums outline-none focus-visible:border-cyan-500 dark:border-white/10 dark:text-cyan-300 dark:focus-visible:border-cyan-400"
              />
              <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                适合已经从 API 日志、监控面板或其他工具得到确切 Token 数时快速核算模型容量。
              </p>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mx-5 mb-5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:bg-rose-950/20 dark:text-rose-300 sm:mx-7"
            >
              {error}
            </div>
          )}
        </div>

        {/* Telemetry Column */}
        <aside
          aria-live="polite"
          className="flex flex-col justify-between bg-slate-50/60 p-6 sm:p-8 dark:bg-[#080c14]/90"
        >
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-3">
              <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                CAPACITY TELEMETRY
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {model.label}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <Metric label="已占用 Token" value={count} />
              <Metric label="上下文窗口总额" value={model.contextWindow} />
              <Metric
                label="剩余输入额度"
                value={remaining}
                danger={remaining !== undefined && remaining < 0}
              />
              <Metric label="参考输出额度" value={model.maxOutput} />
            </div>

            {/* Context Usage Meter */}
            <div className="mt-8 rounded-xl border border-slate-200/80 bg-white/90 p-4 shadow-sm dark:border-white/[0.06] dark:bg-[#0c101b] dark:shadow-none">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  上下文利用率
                </span>
                <strong
                  className={`tabular-nums text-sm font-bold ${
                    percentage > 100
                      ? 'text-rose-600 dark:text-rose-400'
                      : percentage > 80
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-cyan-700 dark:text-cyan-300'
                  }`}
                >
                  {count === undefined ? '—' : `${percentage.toFixed(2)}%`}
                </strong>
              </div>
              <div className="mt-3 h-2 w-full rounded-full bg-slate-200 border border-slate-300/50 p-[1px] overflow-hidden dark:bg-slate-900 dark:border-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    percentage > 100
                      ? 'bg-gradient-to-r from-rose-500 to-red-500 shadow-[0_0_12px_rgba(244,63,94,0.6)]'
                      : percentage > 80
                        ? 'bg-gradient-to-r from-amber-500 to-orange-400 shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                        : 'bg-gradient-to-r from-cyan-500 to-emerald-400 shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Status Diagnostic Message */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
            {count === undefined ? (
              <p className="text-xs text-slate-500">
                输入文本或 Token 数后，这里会实时显示容量评估。
              </p>
            ) : (remaining || 0) < 0 ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs sm:text-sm text-rose-700 leading-relaxed dark:bg-rose-950/20 dark:text-rose-300">
                <strong className="font-semibold text-rose-800 dark:text-rose-200">
                  超出输入上限：
                </strong>{' '}
                超过了 {Math.abs(remaining || 0).toLocaleString('zh-CN')}{' '}
                Token，模型将报错或发生截断，必须精简或分块。
              </div>
            ) : (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-50/50 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed flex items-start gap-3 dark:bg-cyan-950/20 dark:text-slate-300">
                <ArrowRight
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-cyan-600 dark:text-cyan-400"
                />
                <span>
                  {promptBudget === undefined
                    ? '输入完全在窗口容量内；该模型的最大输出值未在官方资料登记，因此不做输出预留判断。'
                    : fitsWithOutput
                      ? '输入处于安全区间内，并且能够完整保留该模型所标称的参考输出空间。'
                      : `输入本身能装下，但若需预留参考输出，建议将输入压缩至 ${promptBudget.toLocaleString('zh-CN')} Token 以内。`}
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

function Metric({
  label,
  value,
  danger = false
}: {
  label: string
  value?: number
  danger?: boolean
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3.5 shadow-sm dark:border-white/[0.06] dark:bg-[#0c101b] dark:shadow-none">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p
        className={`mt-1 font-mono text-xl sm:text-2xl font-bold tracking-tight tabular-nums ${
          danger ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100'
        }`}
      >
        {value === undefined ? '—' : value.toLocaleString('zh-CN')}
      </p>
    </div>
  )
}
