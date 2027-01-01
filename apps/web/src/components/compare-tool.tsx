'use client'

import { Check, Link2, LoaderCircle, Play, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { type ModelDefinition, useCatalog } from '@/lib/models'
import {
  buildNumericShareParams,
  calculateApiBill,
  getPriceRecord,
  PRICING_CATALOG_VERSION,
  type RateOverride,
  readNumericSnapshot,
  selectPricingTier
} from '@/lib/pricing'
import { countLocalTokens } from '@/lib/tokenizers'

const defaultSelected = [
  'gpt-6.2-sol',
  'gpt-6.3-astra',
  'deepseek-flash',
  'qwen-3.5',
  'glm-5',
  'kimi-k3'
]

type RowState = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  count?: number
  source?: string
  error?: string
}

type InputMode = 'text' | 'manual'

export function CompareTool() {
  const { models } = useCatalog('gpt-6.2-sol')
  const localModels = useMemo(() => models.filter((m) => m.mode === 'local'), [models])

  const [inputMode, setInputMode] = useState<InputMode>('text')
  const [text, setText] = useState(
    '分词器会把文字拆成模型能够处理的 token。请比较 GPT-6、DeepSeek、Qwen、GLM 和 Kimi 在中英文混合场景下的差异。Hello, Token Paper!'
  )
  const [manualInput, setManualInput] = useState(10_000)
  const [cacheTokens, setCacheTokens] = useState(0)
  const [outputTokens, setOutputTokens] = useState(1_000)
  const [requestsPerDay, setRequestsPerDay] = useState(100)
  const [days, setDays] = useState(30)
  const [selectedIds, setSelectedIds] = useState<string[]>(defaultSelected)
  const [currency, setCurrency] = useState<'USD' | 'CNY'>('USD')
  const [fxRate, setFxRate] = useState(7.25)
  const [overrides, setOverrides] = useState<Record<string, RateOverride>>({})
  const [results, setResults] = useState<Record<string, RowState>>({})
  const [running, setRunning] = useState(false)
  const [copiedShare, setCopiedShare] = useState(false)
  const [versionNotice, setVersionNotice] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.toString()) return
    const v = params.get('v')
    if (v && v !== PRICING_CATALOG_VERSION) {
      setVersionNotice(`分享链接使用旧价表 ${v}，已按当前 ${PRICING_CATALOG_VERSION} 重算`)
    }
    const m = params.get('m')
    const list = m
      ? m
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 32)
      : defaultSelected
    if (list.length > 0) setSelectedIds([...new Set(list)])
    const parseNonNeg = (key: string) => {
      const raw = params.get(key)
      if (raw === null) return undefined
      const num = Number(raw)
      return Number.isSafeInteger(num) && num >= 0 ? num : undefined
    }
    const snapshot = readNumericSnapshot(params, list)
    setOverrides(snapshot.overrides)
    if (snapshot.manual !== undefined) {
      setInputMode('manual')
      setManualInput(snapshot.manual)
    } else if (Object.keys(snapshot.counts).length) {
      setText('')
      setResults(
        Object.fromEntries(
          Object.entries(snapshot.counts).map(([id, count]) => [
            id,
            { status: 'ready' as const, count, source: '分享的数值快照' }
          ])
        )
      )
    }
    const c = parseNonNeg('c')
    if (c !== undefined) setCacheTokens(c)
    const o = parseNonNeg('o')
    if (o !== undefined) setOutputTokens(o)
    const n = parseNonNeg('n')
    if (n !== undefined) setRequestsPerDay(n)
    const d = parseNonNeg('d')
    if (d !== undefined) setDays(d)
    const cur = params.get('cur')
    if (cur === 'USD' || cur === 'CNY') setCurrency(cur)
    const fx = Number(params.get('fx'))
    if (Number.isFinite(fx) && fx > 0) setFxRate(fx)
  }, [])

  const selectedModels = useMemo(
    () =>
      selectedIds
        .map((id) => localModels.find((m) => m.id === id))
        .filter((m): m is ModelDefinition => Boolean(m)),
    [localModels, selectedIds]
  )

  function toggleModel(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  function updateOverride(
    id: string,
    field: 'inputRate' | 'cacheReadRate' | 'outputRate',
    raw: string
  ) {
    setOverrides((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: raw.trim() === '' ? null : raw }
    }))
  }

  function resetOverrides() {
    setOverrides({})
  }

  async function runCompare() {
    if (!selectedModels.length) return
    setRunning(true)
    const initial: Record<string, RowState> = {}
    for (const m of selectedModels) initial[m.id] = { status: 'loading' }
    setResults((prev) => ({ ...prev, ...initial }))

    await Promise.all(
      selectedModels.map(async (model) => {
        if (!model.tokenizer) return
        try {
          const res = await countLocalTokens(model.tokenizer, text)
          setResults((prev) => ({
            ...prev,
            [model.id]: { status: 'ready', count: res.count, source: res.vocabSource }
          }))
        } catch (cause) {
          setResults((prev) => ({
            ...prev,
            [model.id]: {
              status: 'error',
              error: cause instanceof Error ? cause.message : '加载失败'
            }
          }))
        }
      })
    )
    setRunning(false)
  }

  async function copyShareLink() {
    const params = buildNumericShareParams({
      models: selectedModels.map((model) => model.id),
      counts: Object.fromEntries(
        selectedModels.map((model) => [model.id, results[model.id]?.count])
      ),
      overrides,
      inputMode,
      manualInput,
      cacheTokens,
      outputTokens,
      requestsPerDay,
      days,
      currency,
      fxRate
    })
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`
    await navigator.clipboard.writeText(url)
    setCopiedShare(true)
    window.setTimeout(() => setCopiedShare(false), 1_600)
  }

  const readyCounts = selectedModels
    .map((m) => (inputMode === 'manual' ? manualInput : results[m.id]?.count))
    .filter((n): n is number => n !== undefined)
  const minCount = readyCounts.length ? Math.min(...readyCounts) : undefined
  const symbol = currency === 'CNY' ? '¥' : '$'
  const factor = currency === 'CNY' ? fxRate : 1

  function formatMoney(usd: number | null) {
    if (usd === null) return '未知'
    const value = usd * factor
    if (value === 0) return `${symbol}0`
    if (value < 0.0001) return `${symbol}${value.toExponential(2)}`
    if (value < 0.1) return `${symbol}${value.toFixed(5)}`
    if (value < 100) return `${symbol}${value.toFixed(3)}`
    return `${symbol}${value.toFixed(2)}`
  }

  const hasAnyOverride = Object.keys(overrides).length > 0

  return (
    <div className="space-y-6">
      {versionNotice && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          {versionNotice}
        </p>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-white/10 dark:bg-[#0c101a]/95">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#070a12]"
            role="group"
            aria-label="输入方式"
          >
            {(
              [
                ['text', '粘贴文本本地分词'],
                ['manual', '按用量直接模拟账单']
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={inputMode === mode}
                onClick={() => setInputMode(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  inputMode === mode
                    ? 'bg-white text-cyan-700 shadow-sm dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>价表版本 {PRICING_CATALOG_VERSION}</span>
            {hasAnyOverride && (
              <Button variant="ghost" size="sm" onClick={resetOverrides}>
                <RotateCcw aria-hidden className="size-3.5" />
                重置假设单价
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              disabled={
                running ||
                selectedModels.length === 0 ||
                (inputMode === 'text' &&
                  selectedModels.some((m) => results[m.id]?.count === undefined))
              }
              onClick={copyShareLink}
            >
              {copiedShare ? (
                <Check aria-hidden className="size-3.5 text-emerald-500" />
              ) : (
                <Link2 aria-hidden className="size-3.5" />
              )}
              {copiedShare ? '已复制数值链接' : '分享数值配置'}
            </Button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          {inputMode === 'text' ? (
            <div>
              <label
                htmlFor="compare-text"
                className="mb-2 block font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                对比文本（本地运行，分享仅包含各模型计数、用量与单价配置，不含正文）
              </label>
              <textarea
                id="compare-text"
                value={text}
                disabled={running}
                onChange={(e) => {
                  setText(e.target.value)
                  setResults({})
                }}
                className="min-h-40 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-4 font-mono text-sm leading-relaxed text-slate-900 outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-[#070a10] dark:text-slate-100"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="font-mono text-xs text-slate-500">
                  当前长度：{text.length.toLocaleString('zh-CN')} 字符
                </p>
                <Button onClick={runCompare} disabled={running || !selectedModels.length}>
                  {running ? (
                    <LoaderCircle aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <Play aria-hidden className="size-4" />
                  )}
                  开始多模型本地对比
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-center rounded-xl border border-slate-200/80 bg-slate-50/60 p-5 dark:border-white/[0.08] dark:bg-[#070a10]/70">
              <label
                htmlFor="compare-manual-input"
                className="mb-2 block font-mono text-xs font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400"
              >
                单次总输入 Token（含缓存读取）
              </label>
              <input
                id="compare-manual-input"
                type="number"
                min={0}
                step={1000}
                value={manualInput}
                onChange={(e) =>
                  setManualInput(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                }
                className="w-full border-b border-slate-300 bg-transparent py-2 font-mono text-4xl font-bold tabular-nums text-cyan-700 outline-none focus:border-cyan-500 dark:border-white/15 dark:text-cyan-300"
              />
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                单次总输入按每条请求独立选档（如 GPT-6 超过 272,000 Token
                整次按长上下文档计费），再乘以日请求数和天数。
              </p>
            </div>
          )}

          <div className="grid gap-3 content-start rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/[0.08] dark:bg-[#070a10]/70">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="compare-cache"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  其中缓存读取 Token
                </label>
                <input
                  id="compare-cache"
                  type="number"
                  min={0}
                  value={cacheTokens}
                  onChange={(e) =>
                    setCacheTokens(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                  }
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="compare-output"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  每次输出 Token
                </label>
                <input
                  id="compare-output"
                  type="number"
                  min={0}
                  value={outputTokens}
                  onChange={(e) =>
                    setOutputTokens(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                  }
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="compare-rpd"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  日请求数
                </label>
                <input
                  id="compare-rpd"
                  type="number"
                  min={0}
                  value={requestsPerDay}
                  onChange={(e) =>
                    setRequestsPerDay(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                  }
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="compare-days"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  使用天数
                </label>
                <input
                  id="compare-days"
                  type="number"
                  min={0}
                  max={365}
                  value={days}
                  onChange={(e) => setDays(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">币种</span>
                <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-white/10 dark:bg-[#0c101a]">
                  {(['USD', 'CNY'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCurrency(item)}
                      className={`flex-1 rounded-md py-1.5 text-xs font-mono font-semibold transition-colors ${
                        currency === item
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label
                  htmlFor="compare-fx"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  汇率（1 USD）
                </label>
                <input
                  id="compare-fx"
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={fxRate}
                  onChange={(e) => setFxRate(Math.max(0.01, Number(e.target.value) || 7.25))}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/[0.08]">
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            选择参与对比的本地模型（共 {(requestsPerDay * days).toLocaleString('zh-CN')} 次请求）：
          </p>
          <div className="flex flex-wrap gap-2">
            {localModels.slice(0, 12).map((model) => {
              const active = selectedIds.includes(model.id)
              return (
                <button
                  key={model.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleModel(model.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400'
                  }`}
                >
                  {model.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0c101a]/95">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 font-mono text-xs text-slate-500 dark:border-white/[0.08] dark:bg-[#090d16]">
              <th className="px-4 py-3">模型 / 计价档位</th>
              <th className="px-4 py-3 text-right">单次输入</th>
              <th className="px-4 py-3 text-right">未缓存 ($/1M)</th>
              <th className="px-4 py-3 text-right">缓存读 ($/1M)</th>
              <th className="px-4 py-3 text-right">输出 ($/1M)</th>
              <th className="px-4 py-3 text-right">单次费用</th>
              <th className="px-4 py-3 text-right">周期合计</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {selectedModels.map((model) => {
              const row = results[model.id] ?? { status: 'idle' }
              const inputCount = inputMode === 'manual' ? manualInput : row.count
              const priceRecord = getPriceRecord(model.id)
              const tier = selectPricingTier(priceRecord, inputCount ?? 0)
              const override = overrides[model.id]
              const bill =
                inputCount !== undefined
                  ? calculateApiBill(priceRecord, {
                      totalInputTokens: inputCount,
                      cachedReadTokens: cacheTokens,
                      outputTokens,
                      requestsPerDay,
                      days,
                      contextWindow: model.contextWindow,
                      maxOutput: model.maxOutput,
                      override
                    })
                  : undefined
              const diff =
                inputCount !== undefined && minCount !== undefined
                  ? inputCount - minCount
                  : undefined

              return (
                <tr key={model.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {model.label}
                      </span>
                      {bill?.isLocalAssumption ? (
                        <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-mono text-amber-700 dark:text-amber-300">
                          本机假设
                        </span>
                      ) : priceRecord.verified ? (
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                          已核实
                        </span>
                      ) : (
                        <span className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-400">
                          待核实
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {row.status === 'error' && inputMode === 'text' ? (
                        <span className="text-rose-600 dark:text-rose-400">{row.error}</span>
                      ) : (
                        <>
                          {bill?.valid ? bill.tierLabel : tier.label}
                          {row.source && inputMode === 'text' ? ` · ${row.source}` : ''}
                          {diff !== undefined && inputMode === 'text'
                            ? diff === 0
                              ? ' · 基准最少'
                              : ` · +${diff}`
                            : ''}
                          {priceRecord.sourceUrl && (
                            <>
                              {' · '}
                              <a
                                href={priceRecord.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline hover:text-cyan-600"
                              >
                                依据
                              </a>
                            </>
                          )}
                        </>
                      )}
                    </div>
                    {bill && !bill.valid && (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{bill.error}</p>
                    )}
                    {bill?.valid && bill.warnings.length > 0 && (
                      <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                        {bill.warnings.join('；')}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-cyan-700 dark:text-cyan-300 align-top">
                    {row.status === 'loading' && inputMode === 'text' ? (
                      <LoaderCircle aria-label="计算中" className="ml-auto size-4 animate-spin" />
                    ) : inputCount !== undefined ? (
                      inputCount.toLocaleString('zh-CN')
                    ) : (
                      '—'
                    )}
                  </td>
                  {(['inputRate', 'cacheReadRate', 'outputRate'] as const).map((field) => {
                    const displayVal =
                      override?.[field] !== undefined
                        ? (override[field] ?? '')
                        : (tier[field] ?? '')
                    return (
                      <td key={field} className="px-4 py-3 text-right align-top">
                        <input
                          aria-label={`${model.label} ${field}`}
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="未知"
                          value={displayVal}
                          onChange={(e) => updateOverride(model.id, field, e.target.value)}
                          className="w-20 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums placeholder:text-slate-400 dark:border-white/10"
                        />
                      </td>
                    )
                  })}
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 align-top">
                    {!bill?.valid ? (
                      '—'
                    ) : bill.perRequest.total !== null ? (
                      formatMoney(bill.perRequest.total)
                    ) : (
                      <span className="text-xs text-slate-500">
                        已知 {formatMoney(bill.perRequest.knownSubtotal)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white align-top">
                    {!bill?.valid ? (
                      '—'
                    ) : bill.monthly.total !== null ? (
                      <div>
                        <div>{formatMoney(bill.monthly.total)}</div>
                        <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                          入 {formatMoney(bill.monthly.uncachedInput)} / 缓{' '}
                          {formatMoney(bill.monthly.cacheRead)} / 出{' '}
                          {formatMoney(bill.monthly.output)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs font-normal text-amber-700 dark:text-amber-300">
                        未知（小计 {formatMoney(bill.monthly.knownSubtotal)}）
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-white/[0.08]">
          未知单价绝不按免费计算；修改任一单价仅作为本机假设试算，不会写回公开价表。Gemini 与 Claude
          为避免误消耗配额，请前往
          <a href="/tokenizer" className="mx-1 underline">
            分词计算页
          </a>
          手动触发单次官方计数。
        </p>
      </section>
    </div>
  )
}
