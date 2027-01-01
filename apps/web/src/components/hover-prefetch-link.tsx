'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { useEffect, useState } from 'react'

type HoverPrefetchLinkProps = ComponentProps<typeof Link> & {
  hoverPrefetch?: boolean
}

export function HoverPrefetchLink({
  hoverPrefetch = true,
  onMouseEnter,
  prefetch,
  ...props
}: HoverPrefetchLinkProps) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!hoverPrefetch) setActive(false)
  }, [hoverPrefetch])

  return (
    <Link
      {...props}
      prefetch={hoverPrefetch ? (active ? null : false) : prefetch}
      onMouseEnter={(event) => {
        if (hoverPrefetch) setActive(true)
        onMouseEnter?.(event)
      }}
    />
  )
}
