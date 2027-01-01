import type { Metadata } from 'next'
import Script from 'next/script'
import { ServiceWorkerRegister } from '@/components/service-worker-register'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { ThemeProvider } from '@/components/theme-provider'
import { site } from '@/lib/site'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: site.title,
    template: `%s | ${site.name}`
  },
  description: site.description,
  verification: {
    other: {
      'msvalidate.01': site.bingSiteVerification,
      // 'google-adsense-account': site.googleAdsenseAccount,
      'baidu-site-verification': site.baiduSiteVerification
    }
  }
}

const themeInitScript = `
  (function() {
    try {
      var t = localStorage.getItem('token-paper-theme');
      var m = window.matchMedia('(prefers-color-scheme: dark)').matches;
      var isDark = t === 'dark' || (!t && m);
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
      }
    } catch (e) {}
  })();
`

const baiduAnalyticsScript = site.baiduAnalyticsId
  ? `
  var _hmt = _hmt || [];
  (function() {
    var hm = document.createElement("script");
    hm.src = "https://hm.baidu.com/hm.js?${site.baiduAnalyticsId}";
    var s = document.getElementsByTagName("script")[0]; 
    s.parentNode.insertBefore(hm, s);
  })();
`
  : null

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {baiduAnalyticsScript && (
          <script dangerouslySetInnerHTML={{ __html: baiduAnalyticsScript }} />
        )}
        {/* <link rel="dns-prefetch" href="https://pagead2.googlesyndication.com" /> */}
        <link rel="dns-prefetch" href="https://hm.baidu.com" />
      </head>
      <body>
        <ThemeProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
        </ThemeProvider>
        <ServiceWorkerRegister />
        {/* <Script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${site.googleAdsenseAccount}`}
          strategy="lazyOnload"
          crossOrigin="anonymous"
        /> */}
        
      </body>
    </html>
  )
}
