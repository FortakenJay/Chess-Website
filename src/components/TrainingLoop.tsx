import { ButtonLink } from '@/components/ui'
import type { LoopAction, LoopStep } from '@/lib/trainingLoop'

export function StepCta({
  username,
  action,
  variant,
}: {
  username: string
  action: LoopAction
  variant: 'primary' | 'secondary'
}) {
  const params = { username }
  if (action.to === '/drill/$username') {
    return (
      <ButtonLink variant={variant} className="w-full sm:w-auto" to={action.to} params={params} search={action.search}>
        {action.label}
      </ButtonLink>
    )
  }
  if (action.to === '/trainer/$username' || action.to === '/roadmap/$username') {
    return (
      <ButtonLink variant={variant} className="w-full sm:w-auto" to={action.to} params={params} search={action.search}>
        {action.label}
      </ButtonLink>
    )
  }
  return (
    <ButtonLink variant={variant} className="w-full sm:w-auto" to={action.to} params={params}>
      {action.label}
    </ButtonLink>
  )
}

/** What to do after the first step: one row each, no paragraphs. */
export function NextSteps({ username, steps }: { username: string; steps: LoopStep[] }) {
  if (steps.length === 0) return null
  return (
    <section className="mt-8" aria-labelledby="next-steps">
      <h2 id="next-steps" className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
        Then
      </h2>
      <ol className="mt-3 list-none divide-y divide-line border border-line bg-surface/95 p-0">
        {steps.map((step) => (
          <li
            key={step.id}
            className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-accent">{step.kicker}</p>
              <h3 className="mt-1.5 font-display text-xl uppercase leading-none text-ink">{step.title}</h3>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
              <StepCta username={username} action={step.primary} variant="secondary" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
