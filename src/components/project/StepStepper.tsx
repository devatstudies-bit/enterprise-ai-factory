'use client'

import { cn } from '@/lib/utils'
import { Check, X, Clock, Circle } from 'lucide-react'
import type { StepStatus } from '@/types'

const STEP_LABELS = ['Intake', 'Value Hypothesis', 'Feasibility', 'Risk Classification', 'Data Readiness']

interface Step {
  stepNumber: number
  status: StepStatus
}

interface Props {
  steps: Step[]
  currentStep?: number
  onStepClick?: (stepNumber: number) => void
}

const STATUS_ICON: Record<StepStatus, React.ReactNode> = {
  PENDING:   <Circle className="h-4 w-4 text-gray-300" />,
  IN_REVIEW: <Clock  className="h-4 w-4 text-amber-500" />,
  APPROVED:  <Check  className="h-4 w-4 text-green-600" />,
  REJECTED:  <X      className="h-4 w-4 text-red-500"   />,
}

const STATUS_RING: Record<StepStatus, string> = {
  PENDING:   'border-gray-200 bg-gray-50',
  IN_REVIEW: 'border-amber-300 bg-amber-50',
  APPROVED:  'border-green-300 bg-green-50',
  REJECTED:  'border-red-300 bg-red-50',
}

export function StepStepper({ steps, currentStep, onStepClick }: Props) {
  const approvedCount = steps.filter(s => s.status === 'APPROVED').length

  return (
    <div className="w-full">
      {/* Progress header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-gray-500">Approval Progress</span>
        <span className="text-xs font-semibold text-gray-900">{approvedCount}/5 approved</span>
      </div>

      {/* Step track */}
      <div className="flex items-center gap-0">
        {STEP_LABELS.map((label, i) => {
          const stepNumber = i + 1
          const step = steps.find(s => s.stepNumber === stepNumber)
          const status: StepStatus = step?.status ?? 'PENDING'
          const isActive = currentStep === stepNumber

          return (
            <div key={stepNumber} className="flex flex-1 items-center">
              <button
                onClick={() => onStepClick?.(stepNumber)}
                className={cn(
                  'flex flex-col items-center gap-1.5 flex-1 group transition-all',
                  onStepClick ? 'cursor-pointer' : 'cursor-default'
                )}
              >
                <div className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all',
                  STATUS_RING[status],
                  isActive && 'ring-2 ring-blue-300 ring-offset-1'
                )}>
                  {STATUS_ICON[status]}
                </div>
                <span className={cn(
                  'text-[10px] font-medium text-center leading-tight',
                  isActive ? 'text-blue-700' : 'text-gray-500'
                )}>
                  {label}
                </span>
              </button>

              {/* Connector line */}
              {i < STEP_LABELS.length - 1 && (
                <div className={cn(
                  'h-0.5 w-4 flex-shrink-0',
                  status === 'APPROVED' ? 'bg-green-300' : 'bg-gray-200'
                )} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
