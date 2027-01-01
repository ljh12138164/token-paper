import type { Metadata } from 'next'
import siteConfig from '../../site.config.json'

export const site = siteConfig

export function pageMetadata(path: string): Metadata {
  const page = site.pages.find((candidate) => candidate.path === path)
  if (!page) throw new Error(`Unknown public page: ${path}`)

  return {
    title: page.path === '/' ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: site.name,
      title: page.title,
      description: page.description,
      url: page.path
    },
    twitter: {
      card: 'summary',
      title: page.title,
      description: page.description
    }
  }
}
