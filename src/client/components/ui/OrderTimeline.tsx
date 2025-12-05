import { Check, Clock, Circle } from 'lucide-react'
import { cn } from '../../lib/utils'

interface TimelineStage {
  key: string
  label: string
  description?: string
  completedAt?: string
}

interface OrderTimelineProps {
  currentStatus: string
  statusHistory?: Array<{
    status: string
    created_at: string
    notes?: string
  }>
  orientation?: 'horizontal' | 'vertical'
}

const STAGES: TimelineStage[] = [
  { key: 'PENDING_REVIEW', label: 'Submitted', description: 'Request received' },
  { key: 'APPROVED', label: 'Approved', description: 'Project approved' },
  { key: 'AWAITING_PAYMENT', label: 'Payment', description: 'Awaiting payment' },
  { key: 'IN_PRODUCTION', label: 'Production', description: 'Work in progress' },
  { key: 'REVIEWING_DRAFTS', label: 'Review', description: 'Drafts ready' },
  { key: 'FINAL_DELIVERY', label: 'Delivery', description: 'Files ready' },
  { key: 'COMPLETED', label: 'Complete', description: 'Project finished' },
]

// Map status to stage index (some statuses map to same visual stage)
const STATUS_TO_STAGE: Record<string, number> = {
  PENDING_REVIEW: 0,
  AWAITING_CLIENT_INFO: 0,
  APPROVED: 1,
  AWAITING_PAYMENT: 2,
  IN_PRODUCTION: 3,
  REVIEWING_DRAFTS: 4,
  FINAL_DELIVERY: 5,
  COMPLETED: 6,
  CANCELLED: -1,
}

export default function OrderTimeline({
  currentStatus,
  statusHistory = [],
  orientation = 'horizontal',
}: OrderTimelineProps) {
  const currentStageIndex = STATUS_TO_STAGE[currentStatus] ?? 0
  const isCancelled = currentStatus === 'CANCELLED'

  // Get completion dates from history
  const getCompletedAt = (stageKey: string): string | undefined => {
    const historyItem = statusHistory.find((h) => h.status === stageKey)
    return historyItem?.created_at
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  if (orientation === 'vertical') {
    return (
      <div className="space-y-0">
        {STAGES.map((stage, index) => {
          const isCompleted = index < currentStageIndex
          const isCurrent = index === currentStageIndex && !isCancelled
          const isPending = index > currentStageIndex
          const completedAt = getCompletedAt(stage.key)

          return (
            <div key={stage.key} className="flex gap-4">
              {/* Timeline line and dot */}
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all',
                    isCompleted && 'bg-green-500 border-green-500 text-white',
                    isCurrent && 'bg-brand-600 border-brand-600 text-white',
                    isPending && 'bg-white border-surface-300 text-surface-400',
                    isCancelled && index === 0 && 'bg-red-500 border-red-500 text-white'
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4" />
                  ) : isCurrent ? (
                    <Clock className="w-4 h-4" />
                  ) : (
                    <Circle className="w-3 h-3" />
                  )}
                </div>
                {index < STAGES.length - 1 && (
                  <div
                    className={cn(
                      'w-0.5 h-12 transition-all',
                      index < currentStageIndex ? 'bg-green-500' : 'bg-surface-200'
                    )}
                  />
                )}
              </div>

              {/* Content */}
              <div className="pb-8">
                <p
                  className={cn(
                    'font-medium',
                    isCurrent ? 'text-brand-600' : isCompleted ? 'text-surface-900' : 'text-surface-400'
                  )}
                >
                  {stage.label}
                </p>
                {stage.description && (
                  <p className="text-sm text-surface-500">{stage.description}</p>
                )}
                {completedAt && (
                  <p className="text-xs text-surface-400 mt-1">{formatDate(completedAt)}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  // Horizontal orientation
  return (
    <div className="w-full">
      {/* Progress bar */}
      <div className="relative mb-8">
        {/* Background line */}
        <div className="absolute top-4 left-0 right-0 h-1 bg-surface-200 rounded" />

        {/* Progress line */}
        <div
          className={cn(
            'absolute top-4 left-0 h-1 rounded transition-all duration-500',
            isCancelled ? 'bg-red-500' : 'bg-brand-600'
          )}
          style={{
            width: isCancelled ? '0%' : `${Math.max(0, (currentStageIndex / (STAGES.length - 1)) * 100)}%`,
          }}
        />

        {/* Stage dots */}
        <div className="relative flex justify-between">
          {STAGES.map((stage, index) => {
            const isCompleted = index < currentStageIndex
            const isCurrent = index === currentStageIndex && !isCancelled
            const isPending = index > currentStageIndex
            const completedAt = getCompletedAt(stage.key)

            return (
              <div key={stage.key} className="flex flex-col items-center">
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center border-2 bg-white transition-all z-10',
                    isCompleted && 'bg-green-500 border-green-500 text-white',
                    isCurrent && 'bg-brand-600 border-brand-600 text-white ring-4 ring-brand-100',
                    isPending && 'border-surface-300 text-surface-400',
                    isCancelled && 'border-red-500 text-red-500'
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4" />
                  ) : isCurrent ? (
                    <Clock className="w-4 h-4" />
                  ) : (
                    <span className="text-xs font-medium">{index + 1}</span>
                  )}
                </div>
                <div className="mt-2 text-center">
                  <p
                    className={cn(
                      'text-xs font-medium',
                      isCurrent ? 'text-brand-600' : isCompleted ? 'text-surface-700' : 'text-surface-400'
                    )}
                  >
                    {stage.label}
                  </p>
                  {completedAt && (
                    <p className="text-xs text-surface-400">{formatDate(completedAt)}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Current status message */}
      {isCancelled ? (
        <div className="text-center p-4 bg-red-50 rounded-lg">
          <p className="text-red-700 font-medium">This order has been cancelled</p>
        </div>
      ) : (
        <div className="text-center">
          <p className="text-surface-600">
            Current status:{' '}
            <span className="font-medium text-brand-600">
              {STAGES[currentStageIndex]?.description || 'Processing'}
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
