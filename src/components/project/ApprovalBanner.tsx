'use client'

import { useState } from 'react'
import { CheckCircle, XCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  projectId: string
  stepNumber: number
  currentStatus: string
  canApprove: boolean
  onAction: () => void
}

export function ApprovalBanner({ projectId, stepNumber, currentStatus, canApprove, onAction }: Props) {
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null)
  const [notes, setNotes] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)

  const handleAction = async (action: 'approve' | 'reject') => {
    if (action === 'reject' && !notes.trim()) {
      setShowRejectForm(true)
      return
    }
    setLoading(action)
    try {
      const res = await fetch(`/api/projects/${projectId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stepNumber, action, notes: notes || undefined }),
      })
      if (!res.ok) throw new Error('Request failed')
      onAction()
      setShowRejectForm(false)
      setNotes('')
    } catch {
      alert('Action failed. Please try again.')
    } finally {
      setLoading(null)
    }
  }

  if (currentStatus === 'APPROVED') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-4 py-3">
        <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
        <span className="text-sm font-medium text-green-800">This step has been approved.</span>
      </div>
    )
  }

  if (currentStatus === 'REJECTED') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3">
        <XCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
        <span className="text-sm font-medium text-red-800">This step was rejected. Please revise and resubmit.</span>
      </div>
    )
  }

  if (!canApprove || currentStatus !== 'IN_REVIEW') return null

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-medium text-amber-900 mb-3">This step is awaiting your approval.</p>

      {showRejectForm && (
        <div className="mb-3">
          <label className="block text-xs font-medium text-gray-700 mb-1">Rejection notes (required)</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={3}
            placeholder="Explain why this step is being rejected..."
          />
        </div>
      )}

      <div className="flex gap-2">
        <Button size="sm" onClick={() => handleAction('approve')} disabled={!!loading}>
          {loading === 'approve' ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <CheckCircle className="h-3.5 w-3.5 mr-1.5" />}
          Approve
        </Button>
        <Button size="sm" variant="outline" onClick={() => handleAction('reject')} disabled={!!loading}>
          {loading === 'reject' ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <XCircle className="h-3.5 w-3.5 mr-1.5" />}
          Reject
        </Button>
        {showRejectForm && (
          <Button size="sm" variant="ghost" onClick={() => { setShowRejectForm(false); setNotes('') }}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}
