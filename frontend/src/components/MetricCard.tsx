import type { LucideIcon } from 'lucide-react'

interface MetricCardProps {
  title: string
  value: string
  description: string
  icon: LucideIcon
}

export default function MetricCard({
  title,
  value,
  description,
}: MetricCardProps) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface p-4">
      <p className="text-sm text-muted">
        {title}
      </p>

      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>

      {description && (
        <p className="mt-2 text-xs text-muted">
          {description}
        </p>
      )}
    </div>
  )
}
