import {
  apiErrorSchema,
  type CountResponse,
  countResponseSchema,
  type Provider
} from '@tokenizer-tool/contracts'

export type RemoteProvider = Provider

export async function countRemoteTokens(
  provider: RemoteProvider,
  model: string,
  text: string,
  file?: File,
  turnstileToken?: string
): Promise<CountResponse> {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL
  if (!apiBase) throw new Error('尚未配置计数服务地址')

  const encodedFile = file
    ? { data: await fileToBase64(file), mediaType: file.type, name: file.name }
    : undefined

  const response = await fetch(`${apiBase.replace(/\/$/, '')}/api/count/${provider}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ file: encodedFile, model, provider, text, turnstileToken })
  })
  const payload: unknown = await response.json()

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(payload)
    throw new Error(parsed.success ? parsed.data.error.message : '官方计数服务暂不可用')
  }
  return countResponseSchema.parse(payload)
}

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.readAsDataURL(file)
  })
}
