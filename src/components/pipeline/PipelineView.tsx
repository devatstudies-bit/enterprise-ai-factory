'use client'

import { useEffect, useState, useCallback } from 'react'
import { PIPELINE_STEPS } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loader2, AlertCircle, CheckCircle2, Clock, ShieldAlert, Play } from 'lucide-react'
import type { PipelineStepStatus } from '@/types'

interface StepRun {
  stepNumber:    number
  status:        PipelineStepStatus
  startedAt?:    string
  completedAt?:  string
  errorMessage?: string
  output?:       Record<string, unknown>
}

interface Props {
  runId:     string
  projectId: string
  canApproveGate: boolean
}

const STATUS_META: Record<PipelineStepStatus, { label: string; color: string; icon: React.ReactNode }> = {
  WAITING:      { label: 'Waiting',      color: 'secondary', icon: <Clock          className="h-3.5 w-3.5 text-gray-400"  /> },
  RUNNING:      { label: 'Running',      color: 'default',   icon: <Loader2        className="h-3.5 w-3.5 text-blue-600 animate-spin" /> },
  DONE:         { label: 'Done',         color: 'success',   icon: <CheckCircle2   className="h-3.5 w-3.5 text-green-600" /> },
  FAILED:       { label: 'Failed',       color: 'destructive', icon: <AlertCircle  className="h-3.5 w-3.5 text-red-500"   /> },
  NEEDS_REVIEW: { label: 'Needs Review', color: 'warning',   icon: <ShieldAlert    className="h-3.5 w-3.5 text-amber-600" /> },
  SKIPPED:      { label: 'Skipped',      color: 'secondary', icon: null },
}

export function PipelineView({ runId, projectId, canApproveGate }: Props) {
  const [steps, setSteps]               = useState<StepRun[]>([])
  const [overallStatus, setOverallStatus] = useState<string>('RUNNING')
  const [approvingGate, setApprovingGate] = useState(false)

  const poll = useCallback(async () => {
    const res  = await fetch(`/api/pipeline/${runId}/status`)
    const data = await res.json() as { steps: StepRun[]; overallStatus: string }
    setSteps(data.steps ?? [])
    setOverallStatus(data.overallStatus)
    return data.overallStatus
  }, [runId])

  useEffect(() => {
    if (!runId) return
    poll()
    const interval = setInterval(async () => {
      const status = await poll()
      if (status === 'COMPLETED' || status === 'FAILED') clearInterval(interval)
    }, 1500)
    return () => clearInterval(interval)
  }, [runId, poll])

  const handleApproveGate = async () => {
    setApprovingGate(true)
    try {
      await fetch(`/api/pipeline/${runId}/approve-gate`, { method: 'POST' })
      await poll()
    } finally {
      setApprovingGate(false)
    }
  }

  const doneCount = steps.filter(s => s.status === 'DONE').length

  return (
    <div className="space-y-1">
      {/* Overall progress */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {overallStatus === 'RUNNING' && <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />}
          {overallStatus === 'COMPLETED' && <CheckCircle2 className="h-4 w-4 text-green-600" />}
          {overallStatus === 'FAILED' && <AlertCircle className="h-4 w-4 text-red-500" />}
          {overallStatus === 'PAUSED' && <ShieldAlert className="h-4 w-4 text-amber-600" />}
          <span className="text-sm font-medium text-gray-700 capitalize">{overallStatus.toLowerCase().replace('_', ' ')}</span>
        </div>
        <span className="text-xs text-gray-400">{doneCount}/9 complete</span>
      </div>

      {PIPELINE_STEPS.map(def => {
        const run    = steps.find(s => s.stepNumber === def.number)
        const status = run?.status ?? 'WAITING'
        const meta   = STATUS_META[status]

        return (
          <div
            key={def.number}
            className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
              status === 'RUNNING' ? 'border-blue-200 bg-blue-50' :
              status === 'DONE'    ? 'border-green-100 bg-green-50/30' :
              status === 'FAILED'  ? 'border-red-200 bg-red-50' :
              status === 'NEEDS_REVIEW' ? 'border-amber-200 bg-amber-50' :
              'border-gray-100 bg-white'
            }`}
          >
            <span className="mt-0.5 text-xs font-medium text-gray-400 w-5 flex-shrink-0">{def.number}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-gray-900">{def.name}</p>
                {def.isHumanGate && (
                  <span className="text-[10px] bg-purple-100 text-purple-700 rounded px-1.5 py-0.5 font-medium">Human gate</span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">{def.description}</p>
              {run?.errorMessage && (
                <p className="text-xs text-red-600 mt-1 font-medium">{run.errorMessage}</p>
              )}
              {status === 'NEEDS_REVIEW' && canApproveGate && (
                <Button size="sm" className="mt-2" onClick={handleApproveGate} disabled={approvingGate}>
                  {approvingGate
                    ? <><Loader2 className="h-3 w-3 animate-spin mr-1.5" />Approving...</>
                    : <><Play className="h-3 w-3 mr-1.5" />Approve &amp; Continue</>
                  }
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {meta.icon}
              <Badge variant={meta.color as never}>{meta.label}</Badge>
            </div>
          </div>
        )
      })}
    </div>
  )
}
