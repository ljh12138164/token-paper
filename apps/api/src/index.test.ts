import { afterEach, describe, expect, it, vi } from 'vitest'
import api from './index'

const env = {
  ALLOWED_ORIGINS: 'https://token.example.com,http://localhost:3000',
  GEMINI_API_KEY: 'test-gemini-key',
  PROVIDER_RATE_LIMIT: { limit: vi.fn().mockResolvedValue({ success: true }) }
}

afterEach(() => vi.unstubAllGlobals())

describe('token count API', () => {
  it('rejects a request when the provider rate limit is exhausted', async () => {
    const limitedEnv = {
      ...env,
      PROVIDER_RATE_LIMIT: { limit: vi.fn().mockResolvedValue({ success: false }) }
    }
    const response = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({ provider: 'gemini', model: 'gemini-2.5-flash', text: 'hello' })
      },
      limitedEnv
    )

    expect(response.status).toBe(429)
    expect(response.headers.get('Retry-After')).toBe('60')
  })

  it('rejects an unapproved origin', async () => {
    const response = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://other.example.com' },
        body: JSON.stringify({ provider: 'gemini', model: 'gemini-2.5-flash', text: 'hello' })
      },
      env
    )

    expect(response.status).toBe(403)
  })

  it('normalizes a Gemini token count', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ totalTokens: 17 })))
    const response = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({ provider: 'gemini', model: 'gemini-2.5-flash', text: 'hello' })
      },
      env
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      inputTokens: 17,
      mode: 'provider-estimate',
      provider: 'gemini'
    })
  })

  it('enforces Turnstile verification when configured', async () => {
    const turnstileEnv = {
      ...env,
      TURNSTILE_SECRET: 'secret-value',
      TURNSTILE_HOSTNAMES: 'token.example.com'
    }
    const missing = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({ provider: 'gemini', model: 'gemini-3.7-flash', text: 'hello' })
      },
      turnstileEnv
    )
    expect(missing.status).toBe(403)

    const upstream = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('turnstile')) {
        return Response.json({
          success: true,
          action: 'count_tokens',
          hostname: 'token.example.com'
        })
      }
      return Response.json({ totalTokens: 4 })
    })
    vi.stubGlobal('fetch', upstream)

    const valid = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({
          provider: 'gemini',
          model: 'gemini-3.7-flash',
          text: 'hello',
          turnstileToken: 'tok-123'
        })
      },
      turnstileEnv
    )
    expect(valid.status).toBe(200)
  })

  it('rejects unsupported files and mismatched magic bytes before calling Gemini', async () => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    const unsupported = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          text: '',
          file: { name: 'sheet.xlsx', mediaType: 'application/vnd.ms-excel', data: 'AAAA' }
        })
      },
      env
    )
    expect(unsupported.status).toBe(400)

    const spoofed = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          text: '',
          file: { name: 'fake.pdf', mediaType: 'application/pdf', data: btoa('NOT_A_PDF') }
        })
      },
      env
    )
    expect(spoofed.status).toBe(400)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('reports 503 when Claude key is not configured and normalizes counts when configured', async () => {
    const missing = await api.request(
      '/api/count/claude',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({ provider: 'claude', model: 'claude-sonnet-5-6', text: 'hello' })
      },
      env
    )
    expect(missing.status).toBe(503)

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ input_tokens: 9 })))
    const ok = await api.request(
      '/api/count/claude',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({ provider: 'claude', model: 'claude-sonnet-5-6', text: 'hello' })
      },
      { ...env, ANTHROPIC_API_KEY: 'test-anthropic-key' }
    )
    expect(ok.status).toBe(200)
    await expect(ok.json()).resolves.toMatchObject({
      inputTokens: 9,
      provider: 'claude',
      model: 'claude-sonnet-5-6'
    })
  })
})
