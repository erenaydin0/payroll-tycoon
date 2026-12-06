import type { ReactNode } from 'react'

export default function DetailMetric({ label, icon, children, tone }: { label: string; icon?: ReactNode; children: ReactNode; tone?: string }) {
  return <div>
    <dt>{icon}{label}</dt>
    <dd className={tone}>{children}</dd>
  </div>
}
