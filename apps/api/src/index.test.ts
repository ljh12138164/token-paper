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

  it('allows the current Gemini 3.7 Flash model', async () => {
    const upstream = vi.fn().mockResolvedValue(Response.json({ totalTokens: 4 }))
    vi.stubGlobal('fetch', upstream)
    const response = await api.request(
      '/api/count/gemini',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://token.example.com' },
        body: JSON.stringify({ provider: 'gemini', model: 'gemini-3.7-flash', text: 'hello' })
      },
      env
    )

    expect(response.status).toBe(200)
    expect(upstream).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.7-flash:countTokens',
      expect.objectContaining({ method: 'POST' })
    )
  })

  it('rejects unsupported files before calling Gemini', async () => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    const response = await api.request(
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

    expect(response.status).toBe(400)
    expect(upstream).not.toHaveBeenCalled()
  })
})
