'use client'

import { Check, Link2, LoaderCircle, Play, RotateCcw, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { type ModelDefinition, useCatalog } from '@/lib/models'
import {
  type AgentWorkloadInput,
  buildNumericShareParams,
  calculateAgentSessionBill,
  calculateApiBill,
  getLivePriceRecord,
  PRICING_CATALOG_VERSION,
  type RateOverride,
  readNumericSnapshot,
  selectPricingTier
} from '@/lib/pricing'
import { countLocalTokens } from '@/lib/tokenizers'

const defaultSelected = [
  'gpt-6.2-sol',
  'claude-sonnet-5-6',
  'gemini-4-neon',
  'deepseek-flash',
  'qwen-3.5',
  'kimi-k3'
]

type AgentPreset = {
  id: string
  label: string
  desc: string
  config: AgentWorkloadInput
}

const AGENT_PRESETS: AgentPreset[] = [
  {
    id: 'coding-agent',
    label: '10轮 Coding Agent',
    desc: '工具定义 4.5K + 每轮工具回传 1.8K + 1.5x 思考',
    config: {
      turns: 10,
      systemAndToolsTokens: 4500,
      userTurnTokens: 800,
      toolResultGrowthPerTurn: 1800,
      visibleOutputTokens: 600,
      reasoningMultiplier: 1.5,
      promptCacheEnabled: true,
      cacheHitRatio: 0.85,
      runsCount: 1000
    }
  },
  {
    id: 'support-rag',
    label: '5轮客服 RAG',
    desc: '知识片段回传 1.2K/轮 + 高缓存命中',
    config: {
      turns: 5,
      systemAndToolsTokens: 2500,
      userTurnTokens: 300,
      toolResultGrowthPerTurn: 1200,
      visibleOutputTokens: 350,
      reasoningMultiplier: 0,
      promptCacheEnabled: true,
      cacheHitRatio: 0.8,
      runsCount: 1000
    }
  },
  {
    id: 'deep-reasoning',
    label: '3轮深度推理分析',
    desc: '长上下文分析 + 3x Reasoning 思考开销',
    config: {
      turns: 3,
      systemAndToolsTokens: 3000,
      userTurnTokens: 1500,
      toolResultGrowthPerTurn: 2000,
      visibleOutputTokens: 1200,
      reasoningMultiplier: 3,
      promptCacheEnabled: true,
      cacheHitRatio: 0.75,
      runsCount: 1000
    }
  },
  {
    id: 'light-classify',
    label: '1000次轻量分类',
    desc: '单轮结构化分类 + 90% System Prompt 缓存',
    config: {
      turns: 1,
      systemAndToolsTokens: 600,
      userTurnTokens: 250,
      toolResultGrowthPerTurn: 0,
      visibleOutputTokens: 60,
      reasoningMultiplier: 0,
      promptCacheEnabled: true,
      cacheHitRatio: 0.9,
      runsCount: 1000
    }
  }
]

type RowState = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  count?: number
  source?: string
  estimated?: boolean
  error?: string
}

type InputMode = 'text' | 'manual' | 'agent'

function NumericInput({
  id,
  value,
  min = 0,
  max,
  step,
  integer = false,
  disabled = false,
  className,
  onCommit
}: {
  id: string
  value: number
  min?: number
  max?: number
  step?: number
  integer?: boolean
  disabled?: boolean
  className: string
  onCommit: (next: number) => void
}) {
  const [draft, setDraft] = useState(String(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setDraft(String(value))
  }, [value, focused])

  const clamp = (n: number) => {
    let v = integer ? Math.floor(n) : n
    if (v < min) v = min
    if (max !== undefined && v > max) v = max
    return v
  }

  return (
    <input
      id={id}
      name={id}
      type="number"
      inputMode={integer ? 'numeric' : 'decimal'}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      autoComplete="off"
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const raw = e.target.value
        setDraft(raw)
        if (raw.trim() === '') return
        const parsed = Number(raw)
        if (Number.isFinite(parsed)) onCommit(clamp(parsed))
      }}
      onBlur={() => {
        setFocused(false)
        const parsed = Number(draft)
        const next = draft.trim() !== '' && Number.isFinite(parsed) ? clamp(parsed) : clamp(min)
        onCommit(next)
        setDraft(String(next))
      }}
      className={className}
    />
  )
}

export function CompareTool() {
  const { models, pricing: livePricing, pricingVersion } = useCatalog('gpt-6.2-sol')

  const [inputMode, setInputMode] = useState<InputMode>('text')
  const [text, setText] = useState(
    '分词器会把文字拆成模型能够处理的 token。请比较 GPT-6、Claude、Gemini、DeepSeek、Qwen、GLM 和 Kimi 在中英文混合场景下的差异。Hello, Token Paper!'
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
  const [shareMsg, setShareMsg] = useState('')
  const [versionNotice, setVersionNotice] = useState('')
  const [activePresetId, setActivePresetId] = useState<string>('coding-agent')
  const [agentConfig, setAgentConfig] = useState<AgentWorkloadInput>(AGENT_PRESETS[0].config)
  const modeTabRefs = useRef<Partial<Record<InputMode, HTMLButtonElement | null>>>({})
  const hydratedRef = useRef(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.toString()) {
      hydratedRef.current = true
      return
    }
    const v = params.get('v')
    if (v && v !== PRICING_CATALOG_VERSION) {
      setVersionNotice(`分享链接使用旧价表 ${v}，已按当前 ${PRICING_CATALOG_VERSION} 重算`)
    }
    const modeParam = params.get('mode')
    if (modeParam === 'agent') {
      setInputMode('agent')
      const parseNum = (key: string, minVal: number, maxVal?: number, isInt?: boolean) => {
        const raw = params.get(key)
        if (raw === null) return undefined
        const num = Number(raw)
        if (!Number.isFinite(num)) return undefined
        let clamped = isInt ? Math.floor(num) : num
        if (clamped < minVal) clamped = minVal
        if (maxVal !== undefined && clamped > maxVal) clamped = maxVal
        return clamped
      }
      const presetParam = params.get('ap')
      const matchedPreset = presetParam
        ? AGENT_PRESETS.find((p) => p.id === presetParam)
        : undefined
      const baseCfg = matchedPreset ? matchedPreset.config : AGENT_PRESETS[0].config
      const at = parseNum('at', 1, 50, true)
      const asTok = parseNum('as', 0, undefined, true)
      const au = parseNum('au', 0, undefined, true)
      const ag = parseNum('ag', 0, undefined, true)
      const ao = parseNum('ao', 0, undefined, true)
      const ar = parseNum('ar', 0, 10, false)
      const ac = params.get('ac')
      const ah = parseNum('ah', 0, 1, false)
      const an = parseNum('an', 1, undefined, true)
      setActivePresetId(presetParam || 'custom')
      setAgentConfig({
        turns: at ?? baseCfg.turns,
        systemAndToolsTokens: asTok ?? baseCfg.systemAndToolsTokens,
        userTurnTokens: au ?? baseCfg.userTurnTokens,
        toolResultGrowthPerTurn: ag ?? baseCfg.toolResultGrowthPerTurn,
        visibleOutputTokens: ao ?? baseCfg.visibleOutputTokens,
        reasoningMultiplier: ar ?? baseCfg.reasoningMultiplier,
        promptCacheEnabled: ac === null ? baseCfg.promptCacheEnabled : ac !== '0',
        cacheHitRatio: ah ?? baseCfg.cacheHitRatio,
        runsCount: an ?? baseCfg.runsCount
      })
    } else if (modeParam === 'manual') {
      setInputMode('manual')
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
    hydratedRef.current = true
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    const params = new URLSearchParams(window.location.search)
    if (inputMode === 'text') {
      params.delete('mode')
    } else {
      params.set('mode', inputMode)
    }
    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    if (nextUrl !== window.location.pathname + window.location.search) {
      window.history.replaceState({}, '', nextUrl)
    }
  }, [inputMode])

  const selectedModels = useMemo(
    () =>
      selectedIds
        .map((id) => models.find((m) => m.id === id))
        .filter((m): m is ModelDefinition => Boolean(m)),
    [models, selectedIds]
  )

  function toggleModel(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  function selectAllVerified() {
    setSelectedIds(
      models
        .filter((m) => getLivePriceRecord(m.id, livePricing, pricingVersion).verified)
        .map((m) => m.id)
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
        const tokenizer = model.tokenizer ?? 'o200k_base'
        const isEstimate = !model.tokenizer
        try {
          const res = await countLocalTokens(tokenizer, text)
          setResults((prev) => ({
            ...prev,
            [model.id]: {
              status: 'ready',
              count: res.count,
              source: isEstimate ? 'o200k 本地估算（精确计数请用分词页）' : res.vocabSource,
              estimated: isEstimate
            }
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
    let url = ''
    if (inputMode === 'agent') {
      const params = new URLSearchParams({
        v: PRICING_CATALOG_VERSION,
        mode: 'agent',
        ap: activePresetId,
        at: String(agentConfig.turns),
        as: String(agentConfig.systemAndToolsTokens),
        au: String(agentConfig.userTurnTokens),
        ag: String(agentConfig.toolResultGrowthPerTurn),
        ao: String(agentConfig.visibleOutputTokens),
        ar: String(agentConfig.reasoningMultiplier),
        ac: agentConfig.promptCacheEnabled ? '1' : '0',
        ah: String(agentConfig.cacheHitRatio),
        an: String(agentConfig.runsCount ?? 1000),
        cur: currency,
        fx: String(fxRate)
      })
      url = `${window.location.origin}${window.location.pathname}?${params.toString()}`
    } else {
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
      url = `${window.location.origin}${window.location.pathname}?${params.toString()}`
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopiedShare(true)
      setShareMsg('已复制完整配置分享链接')
      window.setTimeout(() => setCopiedShare(false), 1_600)
    } catch {
      setShareMsg('剪贴板复制失败，请检查浏览器权限')
    }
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

  const agentLeaderboard = useMemo(() => {
    const rows = models.map((model) => {
      const record = getLivePriceRecord(model.id, livePricing, pricingVersion)
      const sim = calculateAgentSessionBill(record, {
        ...agentConfig,
        contextWindow: model.contextWindow,
        maxOutput: model.maxOutput
      })
      return { model, record, sim }
    })
    return rows.sort((a, b) => {
      const aCost = a.sim.batchRunsUsd
      const bCost = b.sim.batchRunsUsd
      if (aCost !== null && bCost !== null) {
        if (a.sim.overflow !== b.sim.overflow) return a.sim.overflow ? 1 : -1
        return aCost - bCost
      }
      if (aCost !== null) return -1
      if (bCost !== null) return 1
      return a.model.label.localeCompare(b.model.label)
    })
  }, [models, agentConfig, livePricing, pricingVersion])

  const hasAnyOverride = Object.keys(overrides).length > 0

  return (
    <div className="space-y-6">
      {versionNotice && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          {versionNotice}
        </p>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {shareMsg}
      </span>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-white/10 dark:bg-[#0c101a]/95">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#070a12]"
            role="tablist"
            aria-label="输入方式"
          >
            {(
              [
                ['text', '粘贴文本分词对比'],
                ['manual', '按用量直接模拟账单'],
                ['agent', 'Agent 多轮与推理模拟器']
              ] as const
            ).map(([mode, label], idx, list) => (
              <button
                key={mode}
                ref={(el) => {
                  modeTabRefs.current[mode] = el
                }}
                type="button"
                role="tab"
                aria-selected={inputMode === mode}
                tabIndex={inputMode === mode ? 0 : -1}
                onClick={() => setInputMode(mode)}
                onKeyDown={(e) => {
                  let nextIdx = -1
                  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % list.length
                  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + list.length) % list.length
                  else if (e.key === 'Home') nextIdx = 0
                  else if (e.key === 'End') nextIdx = list.length - 1
                  if (nextIdx >= 0) {
                    e.preventDefault()
                    const nextMode = list[nextIdx][0]
                    setInputMode(nextMode)
                    modeTabRefs.current[nextMode]?.focus()
                  }
                }}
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
            <span>价表版本 {pricingVersion}</span>
            {hasAnyOverride && inputMode !== 'agent' && (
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
                (inputMode !== 'agent' &&
                  (selectedModels.length === 0 ||
                    (inputMode === 'text' &&
                      selectedModels.some((m) => results[m.id]?.count === undefined))))
              }
              onClick={copyShareLink}
            >
              {copiedShare ? (
                <Check aria-hidden className="size-3.5 text-emerald-500" />
              ) : (
                <Link2 aria-hidden className="size-3.5" />
              )}
              {copiedShare ? '已复制链接' : '分享配置'}
            </Button>
          </div>
        </div>

        {inputMode === 'agent' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Sparkles aria-hidden className="size-3.5 text-cyan-600 dark:text-cyan-400" />
                场景预设：
              </span>
              {AGENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={activePresetId === preset.id}
                  onClick={() => {
                    setActivePresetId(preset.id)
                    setAgentConfig(preset.config)
                  }}
                  title={preset.desc}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    activePresetId === preset.id
                      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-white/[0.08] dark:bg-[#070a10]/70">
              <div>
                <label
                  htmlFor="agent-turns"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  单次任务轮数 (1–50)
                </label>
                <NumericInput
                  id="agent-turns"
                  min={1}
                  max={50}
                  integer
                  value={agentConfig.turns}
                  onCommit={(turns) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, turns }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="agent-sys"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  System + Tools 固定前缀
                </label>
                <NumericInput
                  id="agent-sys"
                  min={0}
                  step={500}
                  integer
                  value={agentConfig.systemAndToolsTokens}
                  onCommit={(systemAndToolsTokens) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, systemAndToolsTokens }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="agent-user"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  每轮新增用户输入
                </label>
                <NumericInput
                  id="agent-user"
                  min={0}
                  step={100}
                  integer
                  value={agentConfig.userTurnTokens}
                  onCommit={(userTurnTokens) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, userTurnTokens }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="agent-tool"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  每轮工具回传增长
                </label>
                <NumericInput
                  id="agent-tool"
                  min={0}
                  step={200}
                  integer
                  value={agentConfig.toolResultGrowthPerTurn}
                  onCommit={(toolResultGrowthPerTurn) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, toolResultGrowthPerTurn }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="agent-out"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  每轮可见输出 Token
                </label>
                <NumericInput
                  id="agent-out"
                  min={0}
                  step={100}
                  integer
                  value={agentConfig.visibleOutputTokens}
                  onCommit={(visibleOutputTokens) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, visibleOutputTokens }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="agent-reason"
                  className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                >
                  思考倍率 (Reasoning / 可见输出)
                </label>
                <NumericInput
                  id="agent-reason"
                  min={0}
                  max={10}
                  step={0.5}
                  value={agentConfig.reasoningMultiplier}
                  onCommit={(reasoningMultiplier) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, reasoningMultiplier }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div>
                <label
                  htmlFor="agent-cache-hit"
                  className="mb-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400"
                >
                  <span>Prompt Cache 命中率</span>
                  <button
                    type="button"
                    aria-pressed={agentConfig.promptCacheEnabled}
                    onClick={() => {
                      setActivePresetId('custom')
                      setAgentConfig((prev) => ({
                        ...prev,
                        promptCacheEnabled: !prev.promptCacheEnabled
                      }))
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-mono ${
                      agentConfig.promptCacheEnabled
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                    }`}
                  >
                    {agentConfig.promptCacheEnabled ? '已开启' : '已关闭'}
                  </button>
                </label>
                <NumericInput
                  id="agent-cache-hit"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!agentConfig.promptCacheEnabled}
                  value={agentConfig.cacheHitRatio}
                  onCommit={(cacheHitRatio) => {
                    setActivePresetId('custom')
                    setAgentConfig((prev) => ({ ...prev, cacheHitRatio }))
                  }}
                  className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums disabled:opacity-50 dark:border-white/10 dark:bg-[#0c101a]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="agent-runs"
                    className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                  >
                    批量任务数
                  </label>
                  <NumericInput
                    id="agent-runs"
                    min={1}
                    step={100}
                    integer
                    value={agentConfig.runsCount ?? 1000}
                    onCommit={(runsCount) => {
                      setActivePresetId('custom')
                      setAgentConfig((prev) => ({ ...prev, runsCount }))
                    }}
                    className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                    币种
                  </span>
                  <div className="flex min-h-10 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-white/10 dark:bg-[#0c101a]">
                    {(['USD', 'CNY'] as const).map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={currency === item}
                        onClick={() => setCurrency(item)}
                        className={`flex-1 rounded-md text-xs font-mono font-semibold transition-colors ${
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
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              计算模型：每轮历史上下文线性累计（含
              System+Tools、用户输入、可见输出与工具回传），思考 Token
              按输出单价计费但不带入下轮历史；Claude 开启缓存时首轮写入按 1.25x
              计算，后续轮次按缓存读价计费。
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
              {inputMode === 'text' ? (
                <div>
                  <label
                    htmlFor="compare-text"
                    className="mb-2 block font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    对比文本（本地运行；Claude / Gemini 自动采用 o200k 估算，不消耗官方 API 配额）
                  </label>
                  <textarea
                    id="compare-text"
                    value={text}
                    disabled={running}
                    onChange={(e) => {
                      setText(e.target.value)
                      setResults({})
                    }}
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key === 'Enter' &&
                        !running &&
                        selectedModels.length
                      ) {
                        e.preventDefault()
                        void runCompare()
                      }
                    }}
                    className="min-h-40 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-4 font-mono text-sm leading-relaxed text-slate-900 outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-[#070a10] dark:text-slate-100"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="font-mono text-xs text-slate-500">
                      当前长度：{text.length.toLocaleString('zh-CN')} 字符 · Ctrl/⌘+Enter 运行
                    </p>
                    <Button onClick={runCompare} disabled={running || !selectedModels.length}>
                      {running ? (
                        <LoaderCircle aria-hidden className="size-4 animate-spin" />
                      ) : (
                        <Play aria-hidden className="size-4" />
                      )}
                      开始多模型对比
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
                  <NumericInput
                    id="compare-manual-input"
                    min={0}
                    step={1000}
                    integer
                    value={manualInput}
                    onCommit={setManualInput}
                    className="w-full border-b border-slate-300 bg-transparent py-2 font-mono text-4xl font-bold tabular-nums text-cyan-700 outline-none focus:border-cyan-500 dark:border-white/15 dark:text-cyan-300"
                  />
                  <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    单次总输入按每条请求独立选档（如 GPT-6 超过 272K、Gemini 3.1 Pro 超过
                    200K、Claude Haiku 5.5 超过 100K 自动切换长上下文档），再乘以日请求数和天数。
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
                    <NumericInput
                      id="compare-cache"
                      min={0}
                      integer
                      value={cacheTokens}
                      onCommit={setCacheTokens}
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="compare-output"
                      className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                    >
                      每次输出 Token
                    </label>
                    <NumericInput
                      id="compare-output"
                      min={0}
                      integer
                      value={outputTokens}
                      onCommit={setOutputTokens}
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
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
                    <NumericInput
                      id="compare-rpd"
                      min={0}
                      integer
                      value={requestsPerDay}
                      onCommit={setRequestsPerDay}
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="compare-days"
                      className="mb-1 block text-xs text-slate-500 dark:text-slate-400"
                    >
                      使用天数
                    </label>
                    <NumericInput
                      id="compare-days"
                      min={0}
                      max={365}
                      integer
                      value={days}
                      onCommit={setDays}
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      币种
                    </span>
                    <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-white/10 dark:bg-[#0c101a]">
                      {(['USD', 'CNY'] as const).map((item) => (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={currency === item}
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
                    <NumericInput
                      id="compare-fx"
                      min={0.01}
                      step={0.01}
                      value={fxRate}
                      onCommit={setFxRate}
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums dark:border-white/10 dark:bg-[#0c101a]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/[0.08]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  选择参与对比的模型（已覆盖 OpenAI / Claude / Gemini / DeepSeek / Qwen / GLM /
                  Kimi，共 {(requestsPerDay * days).toLocaleString('zh-CN')} 次请求）：
                </p>
                <button
                  type="button"
                  onClick={selectAllVerified}
                  className="text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-300"
                >
                  全选已核实定价模型
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {models.map((model) => {
                  const active = selectedIds.includes(model.id)
                  const rec = getLivePriceRecord(model.id, livePricing, pricingVersion)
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
                      {rec.verified ? '' : ' · 待核实'}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </section>

      {inputMode === 'agent' ? (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0c101a]/95">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              每 {(agentConfig.runsCount ?? 1000).toLocaleString('zh-CN')} 次 Agent
              任务全模型成本排行榜
            </h2>
            <span className="font-mono text-xs text-slate-500">按总成本升序（超窗口模型置后）</span>
          </div>
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-mono text-xs text-slate-500 dark:border-white/[0.08] dark:bg-[#090d16]">
                <th className="px-4 py-3">排名 / 模型</th>
                <th className="px-4 py-3 text-right">峰值单轮输入</th>
                <th className="px-4 py-3 text-right">单次费用 (开缓存)</th>
                <th className="px-4 py-3 text-right">关缓存费用</th>
                <th className="px-4 py-3 text-right">缓存省费</th>
                <th className="px-4 py-3 text-right">思考占比</th>
                <th className="px-4 py-3 text-right">
                  每 {(agentConfig.runsCount ?? 1000).toLocaleString('zh-CN')} 次总成本
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {agentLeaderboard.map(({ model, record, sim }, idx) => (
                <tr key={model.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex size-5 items-center justify-center rounded bg-slate-100 font-mono text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {sim.batchRunsUsd !== null && !sim.overflow ? idx + 1 : '—'}
                      </span>
                      <Link
                        href={`/models/${model.id}`}
                        className="font-semibold text-slate-900 hover:text-cyan-600 dark:text-white dark:hover:text-cyan-300"
                      >
                        {model.label}
                      </Link>
                      {record.verified ? (
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                          已核实
                        </span>
                      ) : (
                        <span className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-400">
                          待核实
                        </span>
                      )}
                      {sim.overflow && (
                        <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-mono text-rose-700 dark:text-rose-300">
                          超出窗口/输出上限
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      累计输入{' '}
                      {(sim.totalUncachedInputTokens + sim.totalCachedReadTokens).toLocaleString(
                        'zh-CN'
                      )}
                      （缓存 {sim.totalCachedReadTokens.toLocaleString('zh-CN')}） · 计费输出{' '}
                      {(
                        sim.totalVisibleOutputTokens + sim.totalReasoningOutputTokens
                      ).toLocaleString('zh-CN')}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {sim.peakTurnInputTokens.toLocaleString('zh-CN')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatMoney(sim.singleRunUsd)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                    {formatMoney(sim.singleRunNoCacheUsd)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                    {sim.cacheSavingsPct !== null ? `${sim.cacheSavingsPct}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {sim.reasoningSharePct !== null ? `${sim.reasoningSharePct}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-cyan-700 dark:text-cyan-300">
                    {formatMoney(sim.batchRunsUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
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
                const priceRecord = getLivePriceRecord(model.id, livePricing, pricingVersion)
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
                        <Link
                          href={`/models/${model.id}`}
                          className="font-semibold text-slate-900 hover:text-cyan-600 dark:text-white dark:hover:text-cyan-300"
                        >
                          {model.label}
                        </Link>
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
                        {row.estimated && inputMode === 'text' && (
                          <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-mono text-cyan-700 dark:text-cyan-300">
                            估算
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
                        <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                          {bill.error}
                        </p>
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
            未知单价绝不按免费计算；修改任一单价仅作为本机假设试算，不会写回公开价表。Gemini 与
            Claude 在文本对比页使用本地 o200k 估算，如需官方精确计数请前往
            <a href="/tokenizer" className="mx-1 underline">
              分词计算页
            </a>
            。
          </p>
        </section>
      )}
    </div>
  )
}
