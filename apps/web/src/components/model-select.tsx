'use client'

import { useId } from 'react'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { type ModelDefinition, type ModelId, modelGroups } from '@/lib/models'

const providerLabels: Record<(typeof modelGroups)[number], string> = {
  gpt: 'OpenAI / GPT',
  deepseek: 'DeepSeek',
  qwen: 'Qwen / 通义千问',
  glm: 'Zhipu / GLM',
  kimi: 'Moonshot / Kimi',
  gemini: 'Google / Gemini',
  claude: 'Anthropic / Claude'
}

export function ModelSelect({
  models,
  updated,
  value,
  onValueChange,
  localOnly = false,
  label = '选择模型'
}: {
  models: ModelDefinition[]
  updated: string
  value: ModelId
  onValueChange: (value: ModelId) => void
  localOnly?: boolean
  label?: string
}) {
  const selectId = useId()
  return (
    <div>
      <label
        htmlFor={selectId}
        className="mb-2 block text-xs font-semibold uppercase tracking-[.12em] text-[var(--muted)]"
      >
        {label}
      </label>
      <Select value={value} onValueChange={(next) => next && onValueChange(next as ModelId)}>
        <SelectTrigger id={selectId}>
          <SelectValue>
            {(selected) => models.find((m) => m.id === String(selected))?.label}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {modelGroups.map((provider) => {
            const items = models.filter(
              (m) => m.provider === provider && (!localOnly || m.mode === 'local')
            )
            if (items.length === 0) return null
            return (
              <SelectGroup key={provider}>
                <SelectLabel>{providerLabels[provider]}</SelectLabel>
                {items.map((model) => (
                  <SelectItem key={model.id} value={model.id}>
                    {model.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            )
          })}
        </SelectContent>
      </Select>
      <p className="mt-1 text-xs text-slate-500">
        模型库更新 {updated.slice(0, 10)} ·{' '}
        <a className="underline" href="/mcp-guide">
          MCP 接入
        </a>
      </p>
    </div>
  )
}
