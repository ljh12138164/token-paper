import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import ErrorPage, { ErrorActions } from './error'

describe('error page', () => {
  it('renders a recoverable error with both actions', () => {
    const html = renderToStaticMarkup(
      createElement(ErrorPage, { error: new Error('test'), reset: vi.fn() })
    )

    expect(html).toContain('这次计算没有完成。')
    expect(html).toContain('重新尝试')
    expect(html).toContain('href="/"')
  })

  it('connects the retry action to reset', () => {
    const reset = vi.fn()
    const actions = ErrorActions({ reset }) as ReactElement<{
      children: [ReactElement<{ onClick: () => void }>, ReactElement]
    }>
    const [retry] = actions.props.children

    retry.props.onClick()

    expect(reset).toHaveBeenCalledOnce()
  })
})
