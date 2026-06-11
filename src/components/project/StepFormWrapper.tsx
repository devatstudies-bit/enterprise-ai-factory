'use client'

import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ApprovalBanner } from './ApprovalBanner'
import { Loader2, Save, Send } from 'lucide-react'

interface Props {
  projectId:   string
  stepNumber:  number
  title:       string
  description: string
  status:      string
  approverName?: string | null
  approvedAt?: string | null
  canApprove:  boolean
  children:    React.ReactNode
  onSave:      () => Promise<Record<string, unknown>>
  onReload:    () => void
}

export function StepFormWrapper({
  projectId,
  stepNumber,
  title,
  description,
  status,
  approverName,
  approvedAt,
  canApprove,
  children,
  onSave,
  onReload,
}: Props) {
  const [saving, setSaving]     = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [saved, setSaved]       = useState(false)

  const isLocked = status === 'APPROVED' || status === 'IN_REVIEW'

  const handleSaveDraft = async () => {
    setSaving(true)
    try {
      const formData = await onSave()
      await fetch(`/api/projects/${projectId}/steps/${stepNumber}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formData }),
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const formData = await onSave()
      // Save draft first
      await fetch(`/api/projects/${projectId}/steps/${stepNumber}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formData }),
      })
      // Then submit for review
      await fetch(`/api/projects/${projectId}/steps/${stepNumber}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit' }),
      })
      onReload()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <p className="text-sm text-gray-500">{description}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <fieldset disabled={isLocked} className="space-y-4">
            {children}
          </fieldset>

          {!isLocked && (
            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <Button size="sm" variant="outline" onClick={handleSaveDraft} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
                {saved ? 'Saved!' : 'Save Draft'}
              </Button>
              <Button size="sm" onClick={handleSubmit} disabled={submitting}>
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
                Submit for Review
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {approverName && approvedAt && (
        <p className="text-xs text-gray-400">Approved by {approverName} on {new Date(approvedAt).toLocaleDateString()}</p>
      )}

      <ApprovalBanner
        projectId={projectId}
        stepNumber={stepNumber}
        currentStatus={status}
        canApprove={canApprove}
        onAction={onReload}
      />
    </div>
  )
}
