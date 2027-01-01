import type { ReactNode } from 'react'

type FailureStateProps = {
  actions: ReactNode
  code: string
  description: string
  interrupted?: boolean
  label: string
  title: string
}

export function FailureState({
  actions,
  code,
  description,
  interrupted = false,
  label,
  title
}: FailureStateProps) {
  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-260px)] w-[min(1120px,calc(100%_-_40px))] items-center py-12 sm:py-20">
      {/* Background Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 size-[500px] rounded-full bg-cyan-500/10 blur-[130px]"
      />

      <section className="relative grid w-full rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#0d121c]/70 dark:shadow-2xl lg:grid-cols-[.7fr_1.3fr] overflow-hidden">
        {/* Left Telemetry Box */}
        <div className="flex flex-col justify-between border-b border-slate-200 bg-slate-50/80 p-6 sm:p-8 dark:border-white/[0.08] dark:bg-[#090d16]/80 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-4 font-mono text-xs">
            <span className="font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
              {label}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              STATUS {'//'} {code}
            </span>
          </div>

          <div aria-hidden className="my-10">
            <div className="grid grid-cols-[1fr_1fr_.8fr_1fr] gap-2 font-mono text-xs tabular-nums">
              <span className="rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-2 py-3 text-center text-cyan-700 dark:bg-cyan-950/30 dark:text-cyan-300">
                4749
              </span>
              <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-3 text-center text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                20837
              </span>
              <span
                className={`rounded-lg px-2 py-3 text-center font-bold ${
                  interrupted
                    ? 'border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                    : 'border border-dashed border-cyan-500/40 text-cyan-600 dark:text-cyan-400'
                }`}
              >
                {interrupted ? 'ERR' : '404'}
              </span>
              <span className="rounded-lg border border-violet-500/20 bg-violet-500/10 px-2 py-3 text-center text-violet-700 dark:bg-violet-950/30 dark:text-violet-300">
                22911
              </span>
            </div>
            <div className="token-ruler mt-4 h-2 rounded-full border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-900/60" />
            <p className="mt-4 font-mono text-xs text-slate-500 dark:text-slate-400">
              {interrupted
                ? 'EXECUTION_HALTED // 页面计算未完成'
                : 'ROUTE_NOT_FOUND // 目标序列为空'}
            </p>
          </div>
        </div>

        {/* Right Info Box */}
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            HTTP {code} EXCEPTION
          </p>
          <h1 className="mt-3 text-balance text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-4 max-w-xl text-pretty text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>
        </div>
      </section>
    </main>
  )
}
