'use client'

import {
  ArrowUpRight,
  Check,
  Cpu,
  FileText,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Terminal,
  Upload,
  X
} from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { ModelSelect } from '@/components/model-select'
import { TurnstileWidget, turnstileSiteKey } from '@/components/turnstile-widget'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { defaultModel, type ModelId, providerLinks, useCatalog } from '@/lib/models'
import { countRemoteTokens, type RemoteProvider } from '@/lib/provider-api'
import { countLocalTokens, getTokenizerSource, type LocalTokenPiece } from '@/lib/tokenizers'

type Status = 'idle' | 'loading' | 'ready' | 'error'

const sampleText = '分词器会把文字拆成模型能够处理的 token。Hello, tokenizer!'
const acceptedFiles = 'application/pdf,image/png,image/jpeg,image/webp,image/gif'

const tokenPieceStyles = [
  'border-cyan-200 bg-cyan-50 text-cyan-900 hover:border-cyan-400 hover:shadow-sm dark:border-cyan-500/30 dark:bg-cyan-950/30 dark:text-cyan-200 dark:hover:border-cyan-400 dark:hover:shadow-[0_0_15px_rgba(6,182,212,0.25)]',
  'border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400 hover:shadow-sm dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200 dark:hover:border-emerald-400 dark:hover:shadow-[0_0_15px_rgba(16,185,129,0.25)]',
  'border-indigo-200 bg-indigo-50 text-indigo-900 hover:border-indigo-400 hover:shadow-sm dark:border-indigo-500/30 dark:bg-indigo-950/30 dark:text-indigo-200 dark:hover:border-indigo-400 dark:hover:shadow-[0_0_15px_rgba(99,102,241,0.25)]',
  'border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-400 hover:shadow-sm dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:border-amber-400 dark:hover:shadow-[0_0_15px_rgba(245,158,11,0.25)]'
] as const

function showWhitespace(value: string) {
  return value
    .replaceAll(' ', '·')
    .replaceAll('\t', '⇥')
    .replaceAll('\r', '␍')
    .replaceAll('\n', '↵')
}

export function TokenizerWorkbench() {
  const [modelId, setModelId] = useState<ModelId>(defaultModel)
  const [text, setText] = useState(sampleText)
  const [file, setFile] = useState<File>()
  const [count, setCount] = useState<number>()
  const [pieces, setPieces] = useState<LocalTokenPiece[]>([])
  const [vocabSource, setVocabSource] = useState<string>('')
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>()
  const [turnstileReset, setTurnstileReset] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const fileInputId = useId()
  const { model, models, updated } = useCatalog(modelId)
  const isLocal = model.mode === 'local'

  useEffect(() => {
    sequence.current += 1
    setFile(undefined)
    setCount(undefined)
    setPieces([])
    setVocabSource('')
    setError('')
    setStatus('idle')
  }, [modelId])

  useEffect(() => {
    if (isLocal) return
    sequence.current += 1
    setCount(undefined)
    setError('')
    setStatus('idle')
  }, [file, isLocal, text])

  useEffect(() => {
    if (!isLocal || !model.tokenizer) return
    const request = ++sequence.current
    const timer = window.setTimeout(async () => {
      if (!text) {
        setCount(0)
        setPieces([])
        setStatus('ready')
        return
      }
      setStatus('loading')
      setError('')
      try {
        if (!model.tokenizer) return
        const result = await countLocalTokens(model.tokenizer, text, { includePieces: true })
        if (sequence.current !== request) return
        setCount(result.count)
        setPieces(result.pieces)
        setVocabSource(result.vocabSource ?? '')
        setStatus('ready')
      } catch (cause) {
        if (sequence.current !== request) return
        setError(cause instanceof Error ? cause.message : '本地分词器加载失败')
        setStatus('error')
      }
    }, 240)
    return () => window.clearTimeout(timer)
  }, [isLocal, model.tokenizer, modelId, text])

  async function countOfficial() {
    if (isLocal || (!text && !file)) return
    const remoteProvider = model.provider as RemoteProvider
    const request = ++sequence.current
    setStatus('loading')
    setError('')
    try {
      const result = await countRemoteTokens(remoteProvider, model.id, text, file, turnstileToken)
      if (sequence.current !== request) return
      setCount(result.inputTokens)
      setPieces([])
      setVocabSource(result.cached ? '哈希缓存命中' : `${model.providerLabel} 官方接口`)
      setStatus('ready')
    } catch (cause) {
      if (sequence.current !== request) return
      setError(
        cause instanceof Error ? cause.message : `${model.providerLabel} 官方计数服务暂不可用`
      )
      setStatus('error')
    } finally {
      if (turnstileSiteKey) setTurnstileReset((n) => n + 1)
    }
  }

  function reset() {
    sequence.current += 1
    setText('')
    setFile(undefined)
    setCount(undefined)
    setPieces([])
    setVocabSource('')
    setError('')
    setStatus('idle')
  }

  const source =
    model.provider === 'gpt'
      ? providerLinks.gpt.href
      : model.tokenizer
        ? getTokenizerSource(model.tokenizer)
        : providerLinks[model.provider].href
  const sourceLabel =
    model.provider === 'gpt'
      ? providerLinks.gpt.label
      : model.mode === 'local'
        ? '查看固定版本词表'
        : providerLinks[model.provider].label

  return (
    <section
      id="workbench"
      aria-labelledby="workbench-title"
      className="relative rounded-2xl border border-slate-200 bg-white shadow-xl backdrop-blur-2xl ring-1 ring-slate-900/5 overflow-hidden dark:border-white/10 dark:bg-[#0c101a]/95 dark:shadow-2xl dark:ring-white/5"
    >
      <h2 id="workbench-title" className="sr-only">
        Token 计算工作台
      </h2>

      {/* Top Configuration Strip */}
      <div className="grid border-b border-slate-200 bg-slate-50/80 px-5 py-4 sm:grid-cols-[minmax(240px,360px)_1fr] sm:items-center sm:gap-8 sm:px-7 dark:border-white/[0.08] dark:bg-[#090d16]/80">
        <ModelSelect models={models} updated={updated} value={modelId} onValueChange={setModelId} />
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-slate-500 sm:mt-0 sm:justify-end dark:text-slate-400">
          <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <Cpu aria-hidden className="size-3.5 text-cyan-600 dark:text-cyan-400" />
            {model.tokenizerLabel}
          </span>
          <span className="tabular-nums">
            MAX {model.contextWindow.toLocaleString('zh-CN')} TOKENS
          </span>
          <Badge
            className={
              isLocal
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
            }
          >
            {isLocal ? (
              <ShieldCheck
                aria-hidden
                className="size-3.5 text-emerald-600 dark:text-emerald-400"
              />
            ) : (
              <ArrowUpRight aria-hidden className="size-3.5 text-cyan-600 dark:text-cyan-400" />
            )}
            {isLocal ? '浏览器本地 WASM' : `${model.providerLabel} 官方 API`}
          </Badge>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
        {/* Left Column: Input and Options */}
        <div className="border-b border-slate-200 lg:border-b-0 lg:border-r dark:border-white/[0.08]">
          <div className="border-b border-slate-200 bg-slate-50/40 px-5 py-3.5 sm:px-7 dark:border-white/[0.06] dark:bg-white/[0.015]">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900 flex items-center gap-2 dark:text-white">
                <Terminal aria-hidden className="size-4 text-cyan-600 dark:text-cyan-400" />
                {model.label}
              </p>
              <span className="font-mono text-[11px] text-slate-500">PROMPT_BUFFER</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {isLocal
                ? model.provider === 'gpt'
                  ? '使用 tiktoken.js 的 o200k_base（OpenAI 官方页面已核验 GPT-6.x 映射）；同一编码家族的 GPT 子模型会得到相同的原始文本计数。'
                  : '首次加载优先使用国内镜像（hf-mirror.com）并回退 Hugging Face，同时写入浏览器持久缓存，刷新或离线秒开。'
                : `通过 Cloudflare Worker 安全转发到 ${model.providerLabel} 官方计数接口，不进行文本留存（已启用防刷与 SHA-256 哈希缓存）。`}
            </p>
          </div>

          <label htmlFor="token-input" className="sr-only">
            待计算文本
          </label>
          <textarea
            id="token-input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="粘贴或输入要测量的 Prompt 文本……"
            className="min-h-72 w-full resize-y bg-transparent px-5 py-5 text-sm sm:text-base leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 focus:ring-1 focus:ring-cyan-500/40 sm:min-h-80 sm:px-7 font-mono dark:text-slate-200 dark:placeholder:text-slate-600"
          />

          {!isLocal && (
            <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-4 sm:px-7 dark:border-white/[0.08] dark:bg-white/[0.01]">
              {file ? (
                <div className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-[#090d16]">
                  <FileText aria-hidden className="size-4 text-cyan-600 dark:text-cyan-400" />
                  <span className="min-w-0 flex-1 truncate text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                    {file.name}
                  </span>
                  <span className="text-xs tabular-nums font-mono text-slate-500 dark:text-slate-400">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="移除文件"
                    onClick={() => setFile(undefined)}
                    className="size-8 rounded-md"
                  >
                    <X aria-hidden className="size-4" />
                  </Button>
                </div>
              ) : (
                <label
                  htmlFor={fileInputId}
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-4 text-xs sm:text-sm font-medium text-slate-600 transition-colors hover:border-cyan-500/40 hover:text-cyan-700 dark:border-white/15 dark:bg-white/[0.02] dark:text-slate-400 dark:hover:text-cyan-300"
                >
                  <Upload aria-hidden className="size-4" />
                  附加 PDF 或图片（最大约 4 MB）
                  <input
                    id={fileInputId}
                    className="sr-only"
                    type="file"
                    accept={acceptedFiles}
                    onChange={(event) => setFile(event.target.files?.[0])}
                  />
                </label>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5 sm:px-7 dark:border-white/[0.08] dark:bg-[#090d16]/50">
            <p className="text-xs tabular-nums font-mono text-slate-600 dark:text-slate-400">
              <span className="text-slate-900 font-bold dark:text-slate-200">
                {text.length.toLocaleString('zh-CN')}
              </span>{' '}
              字符
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw aria-hidden className="size-3.5" />
                清空
              </Button>
              {!isLocal && (
                <Button
                  size="sm"
                  onClick={countOfficial}
                  disabled={
                    status === 'loading' ||
                    (!text && !file) ||
                    Boolean(turnstileSiteKey && !turnstileToken)
                  }
                >
                  {status === 'loading' && (
                    <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
                  )}
                  调用官方接口
                </Button>
              )}
            </div>
          </div>
          {!isLocal && turnstileSiteKey && (
            <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-2 sm:px-7 dark:border-white/[0.08] dark:bg-[#090d16]/50">
              <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />
            </div>
          )}
        </div>

        {/* Right Column: Telemetry & Results */}
        <aside
          aria-live="polite"
          aria-busy={status === 'loading'}
          className="flex min-h-80 flex-col bg-gradient-to-b from-slate-50 via-white to-slate-100 dark:from-[#0e1422] dark:via-[#0c101a] dark:to-[#090d16]"
        >
          <div className="flex-1 px-6 py-8 sm:px-8 sm:py-9">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-cyan-600 uppercase tracking-wider dark:text-cyan-400">
                TOKEN TELEMETRY
              </span>
              {status === 'ready' && count !== undefined && (
                <span className="inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                  {count === 0 ? '0' : `${count.toLocaleString('zh-CN')} TOKENS`}
                </span>
              )}
            </div>

            <div className="mt-4 flex min-h-24 items-baseline gap-3">
              {status === 'loading' ? (
                <div className="flex items-center gap-2 py-4 text-sm text-cyan-600 dark:text-cyan-400">
                  <LoaderCircle
                    aria-label="正在计算"
                    className="size-7 animate-spin text-cyan-600 dark:text-cyan-400"
                  />
                  <span className="font-mono">CALCULATING...</span>
                </div>
              ) : (
                <strong className="font-mono text-6xl sm:text-7xl font-bold tracking-tight bg-gradient-to-br from-cyan-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent dark:from-cyan-200 dark:via-teal-200 dark:to-emerald-400 dark:drop-shadow-[0_0_30px_rgba(6,182,212,0.35)] tabular-nums">
                  {count ?? '—'}
                </strong>
              )}
            </div>

            <div className="h-px bg-slate-200 my-6 dark:bg-white/[0.08]" aria-hidden />

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {isLocal
                ? '原始文本精确分词，不包含聊天模板、角色消息或自动添加的特殊 Token。'
                : `结果由 ${model.providerLabel} 官方接口直接返回；请求结构和文件内容都会计入输入。`}
            </p>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-700 dark:text-rose-300"
              >
                {error}
              </p>
            )}
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 sm:px-8 dark:border-white/[0.08] dark:bg-[#090d16]/70">
            <div className="flex items-center gap-2 text-xs text-emerald-700 font-mono dark:text-emerald-400">
              <Check aria-hidden className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isLocal ? '文本不离开浏览器' : '本站 Worker 不记录正文'}
                {vocabSource ? ` · ${vocabSource}` : ''}
              </span>
            </div>
            <a
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 hover:text-cyan-600 transition-colors dark:text-cyan-400 dark:hover:text-cyan-300"
              href={source}
              target="_blank"
              rel="noreferrer"
            >
              {sourceLabel}
              <ArrowUpRight aria-hidden className="size-3.5" />
            </a>
          </div>
        </aside>
      </div>

      {/* Bottom Token Breakdown */}
      <div
        className="border-t border-slate-200 bg-slate-50/40 px-5 py-7 sm:px-7 sm:py-8 dark:border-white/[0.08] dark:bg-[#090d16]/40"
        aria-busy={status === 'loading'}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 dark:text-white">
              <span>Token 词组明细</span>
              <span className="font-mono text-xs text-slate-500 font-normal">
                {'//'} PIECE_INSPECTOR
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {!isLocal
                ? '逐 Token 明细取决于供应商接口是否提供。'
                : model.provider !== 'gpt'
                  ? `优先显示 ${model.providerLabel} 解码后的文字；无法单独解码的片段会保留词表符号。`
                  : '空格显示为 ·，换行显示为 ↵，无法单独组成 UTF-8 字符的 Token 显示为字节转义。'}
            </p>
          </div>
          {isLocal && pieces.length > 0 && (
            <span className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs tabular-nums text-cyan-700 shadow-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-cyan-300">
              {pieces.length < (count ?? 0)
                ? `显示前 ${pieces.length} / ${count} 个`
                : `共 ${pieces.length} 个`}
            </span>
          )}
        </div>

        {!isLocal ? (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
            {model.providerLabel} 官方计数接口仅返回 Token 总数，不返回逐个 Token ID 或词组。
          </div>
        ) : status === 'loading' ? (
          <p className="mt-5 flex items-center gap-2 text-xs text-cyan-600 font-mono dark:text-cyan-400">
            <LoaderCircle
              aria-hidden
              className="size-4 animate-spin text-cyan-600 dark:text-cyan-400"
            />
            PARSING TOKEN PIECES...
          </p>
        ) : pieces.length > 0 ? (
          <ol className="mt-5 flex flex-wrap gap-2" aria-label="按顺序排列的 Token 词组">
            {pieces.map((piece, index) => (
              <li
                key={`${index}-${piece.id}`}
                className={`flex min-w-0 max-w-full flex-col rounded-lg border px-3 py-1.5 transition-all duration-150 hover:-translate-y-0.5 cursor-default ${tokenPieceStyles[index % tokenPieceStyles.length]}`}
                title={`第 ${index + 1} 个 Token，ID ${piece.id}`}
              >
                <code className="max-w-48 break-all font-mono text-xs font-bold leading-5">
                  {showWhitespace(piece.value) || '∅'}
                </code>
                <span className="mt-0.5 font-mono text-[10px] tabular-nums opacity-75">
                  #{index + 1} · ID {piece.id}
                  {piece.kind === 'bytes' ? ' · 字节' : ''}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500 font-mono dark:border-white/10 dark:bg-white/[0.01]">
            INPUT TEXT TO INSPECT INDIVIDUAL TOKEN PIECES AND IDS
          </div>
        )}
      </div>
    </section>
  )
}
