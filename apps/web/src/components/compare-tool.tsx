'use client'

import { LoaderCircle, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { type ModelDefinition, useCatalog } from '@/lib/models'
import { countLocalTokens } from '@/lib/tokenizers'

type PriceEntry = { input: number; output: number; note?: string }

// Reference prices (USD per 1M tokens). Users can override any cell inline.
const defaultPrices: Record<string, PriceEntry> = {
  'gpt-6.3-astra': { input: 8, output: 40, note: '短上下文 ≤272K 参考价' },
  'gpt-6.2-sol': { input: 2, output: 10, note: '短上下文 ≤272K 参考价' },
  'gpt-6.1-terra': { input: 1.5, output: 7.5, note: '可编辑参考价' },
  'gpt-6-luna': { input: 0.4, output: 2, note: '可编辑参考价' },
  'deepseek-flash': { input: 0.14, output: 0.28, note: '可编辑参考价' },
  'deepseek-v4-pro': { input: 0.55, output: 2.19, note: '可编辑参考价' },
  'qwen-3.5': { input: 0.3, output: 1.2, note: '可编辑参考价' },
  'glm-5': { input: 0.5, output: 1.5, note: '可编辑参考价' },
  'kimi-k3': { input: 0.6, output: 2.4, note: '可编辑参考价' }
}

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

export function CompareTool() {
  const { models } = useCatalog('gpt-6.2-sol')
  const localModels = useMemo(() => models.filter((m) => m.mode === 'local'), [models])

  const [text, setText] = useState(
    '分词器会把文字拆成模型能够处理的 token。请比较 GPT-6、DeepSeek、Qwen、GLM 和 Kimi 在中英文混合场景下的差异。Hello, Token Paper!'
  )
  const [selectedIds, setSelectedIds] = useState<string[]>(defaultSelected)
  const [expectedOutput, setExpectedOutput] = useState(500)
  const [multiplier, setMultiplier] = useState(1)
  const [currency, setCurrency] = useState<'USD' | 'CNY'>('USD')
  const [fxRate, setFxRate] = useState(7.25)
  const [prices, setPrices] = useState<Record<string, PriceEntry>>(defaultPrices)
  const [results, setResults] = useState<Record<string, RowState>>({})
  const [running, setRunning] = useState(false)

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

  function updatePrice(id: string, field: 'input' | 'output', raw: string) {
    const val = Math.max(0, Number.parseFloat(raw) || 0)
    setPrices((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { input: 0, output: 0 }), [field]: val }
    }))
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

  const readyCounts = selectedModels
    .map((m) => results[m.id]?.count)
    .filter((n): n is number => n !== undefined)
  const minCount = readyCounts.length ? Math.min(...readyCounts) : undefined
  const symbol = currency === 'CNY' ? '¥' : '$'
  const factor = currency === 'CNY' ? fxRate : 1

  function formatCost(usd: number) {
    const value = usd * factor * multiplier
    if (value === 0) return `${symbol}0`
    if (value < 0.0001) return `${symbol}${value.toExponential(2)}`
    if (value < 0.1) return `${symbol}${value.toFixed(5)}`
    return `${symbol}${value.toFixed(4)}`
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-white/10 dark:bg-[#0c101a]/95">
        <div className="grid gap-5 lg:grid-cols-[1.4fr_.8fr]">
          <div>
            <label
              htmlFor="compare-text"
              className="mb-2 block font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              对比文本（全部在浏览器本地计算）
            </label>
            <textarea
              id="compare-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="min-h-40 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-4 font-mono text-sm leading-relaxed text-slate-900 outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-[#070a10] dark:text-slate-100"
            />
            <p className="mt-2 font-mono text-xs text-slate-500">
              当前长度：{text.length.toLocaleString('zh-CN')} 字符
            </p>
          </div>

          <div className="grid gap-4 content-start rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/[0.08] dark:bg-[#070a10]/70">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="compare-output"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  预期输出 Token
                </label>
                <input
                  id="compare-output"
                  type="number"
                  min={0}
                  value={expectedOutput}
                  onChange={(e) => setExpectedOutput(Math.max(0, Number(e.target.value) || 0))}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="compare-multiplier"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  调用次数
                </label>
                <select
                  id="compare-multiplier"
                  value={multiplier}
                  onChange={(e) => setMultiplier(Number(e.target.value))}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-white/10 dark:bg-[#0c101a]"
                >
                  <option value={1}>1 次</option>
                  <option value={1000}>1,000 次</option>
                  <option value={1_000_000}>1,000,000 次</option>
                </select>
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

        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/[0.08]">
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            选择参与对比的本地模型（首次选择开源词表会按需下载并写入持久缓存）：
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
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 font-mono text-xs text-slate-500 dark:border-white/[0.08] dark:bg-[#090d16]">
              <th className="px-4 py-3">模型</th>
              <th className="px-4 py-3 text-right">输入 Token</th>
              <th className="px-4 py-3 text-right">vs 最少</th>
              <th className="px-4 py-3 text-right">字符 / Token</th>
              <th className="px-4 py-3 text-right">输入单价 ($/1M)</th>
              <th className="px-4 py-3 text-right">输出单价 ($/1M)</th>
              <th className="px-4 py-3 text-right">预估总费用</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {selectedModels.map((model) => {
              const row = results[model.id] ?? { status: 'idle' }
              const price = prices[model.id] ?? { input: 0, output: 0 }
              const inputUsd = row.count !== undefined ? (row.count / 1_000_000) * price.input : 0
              const outputUsd = (expectedOutput / 1_000_000) * price.output
              const totalUsd = row.count !== undefined ? inputUsd + outputUsd : 0
              const diff =
                row.count !== undefined && minCount !== undefined ? row.count - minCount : undefined
              const longContextWarning =
                (model.id === 'gpt-6.2-sol' || model.id === 'gpt-6.3-astra') &&
                (row.count ?? 0) > 272_000

              return (
                <tr key={model.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {model.label}
                    </div>
                    <div className="text-xs text-slate-500">
                      {row.status === 'error' ? row.error : (row.source ?? model.tokenizerLabel)}
                      {longContextWarning && ' · 超过 272K 按长上下文计费'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-cyan-700 dark:text-cyan-300">
                    {row.status === 'loading' ? (
                      <LoaderCircle aria-label="计算中" className="ml-auto size-4 animate-spin" />
                    ) : row.count !== undefined ? (
                      row.count.toLocaleString('zh-CN')
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {diff === undefined ? '—' : diff === 0 ? '基准最低' : `+${diff}`}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {row.count ? (text.length / row.count).toFixed(2) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <input
                      aria-label={`${model.label} 输入单价`}
                      type="number"
                      min={0}
                      step={0.01}
                      value={price.input}
                      onChange={(e) => updatePrice(model.id, 'input', e.target.value)}
                      className="w-20 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums dark:border-white/10"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <input
                      aria-label={`${model.label} 输出单价`}
                      type="number"
                      min={0}
                      step={0.01}
                      value={price.output}
                      onChange={(e) => updatePrice(model.id, 'output', e.target.value)}
                      className="w-20 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums dark:border-white/10"
                    />
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {row.count !== undefined ? formatCost(totalUsd) : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-white/[0.08]">
          单价为可编辑参考值（非实时官方账单）；Gemini 与 Claude 为避免误消耗配额，请前往
          <a href="/tokenizer" className="mx-1 underline">
            分词计算页
          </a>
          手动触发单次官方计数。
        </p>
      </section>
    </div>
  )
}
