'use client'

import { useState } from 'react'
import { Check, X, Clock, Minus, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface GovernanceItem {
  id:        string
  checkName: string
  category:  string
  status:    string
  evidence?: string | null
  notes?:    string | null
  reviewedBy?: string | null
  reviewedAt?: string | null
}

const STATUS_META: Record<string, { icon: React.ReactNode; variant: string }> = {
  PENDING:        { icon: <Clock       className="h-3.5 w-3.5 text-gray-400" />, variant: 'secondary' },
  IN_REVIEW:      { icon: <Clock       className="h-3.5 w-3.5 text-amber-500" />, variant: 'warning' },
  APPROVED:       { icon: <Check       className="h-3.5 w-3.5 text-green-600" />, variant: 'success' },
  FAILED:         { icon: <X           className="h-3.5 w-3.5 text-red-500"   />, variant: 'destructive' },
  NOT_APPLICABLE: { icon: <Minus       className="h-3.5 w-3.5 text-gray-400" />, variant: 'secondary' },
}

const CATEGORY_LABELS: Record<string, string> = {
  REGISTRY:   'AI Registry',
  RISK:       'Risk',
  PRIVACY:    'Privacy',
  SECURITY:   'Security',
  MODEL_CARD: 'Model Card',
  RELEASE:    'Release Gate',
}

interface Props {
  projectId: string
  items:     GovernanceItem[]
  canUpdate: boolean
}

export function GovernanceChecklist({ projectId, items, canUpdate }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [loadingId, setLoadingId]   = useState<string | null>(null)
  const [evidenceMap, setEvidenceMap] = useState<Record<string, string>>({})

  const handleUpdate = async (itemId: string, status: string) => {
    setLoadingId(itemId)
    try {
      await fetch(`/api/governance/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, status, evidence: evidenceMap[itemId] }),
      })
      window.location.reload()
    } finally {
      setLoadingId(null)
    }
  }

  const approvedCount = items.filter(i => i.status === 'APPROVED' || i.status === 'NOT_APPLICABLE').length

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Governance Checklist</CardTitle>
          <span className="text-sm font-medium text-gray-600">{approvedCount}/{items.length} complete</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {items.map(item => {
          const meta      = STATUS_META[item.status] ?? STATUS_META.PENDING
          const isExpanded = expandedId === item.id

          return (
            <div key={item.id} className="rounded-lg border border-gray-100 overflow-hidden">
              <button
                className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50 transition-colors"
                onClick={() => setExpandedId(isExpanded ? null : item.id)}
              >
                <div className="flex-shrink-0">{meta.icon}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">{item.checkName}</p>
                  <p className="text-xs text-gray-400">{CATEGORY_LABELS[item.category] ?? item.category}</p>
                </div>
                <Badge variant={meta.variant as never}>{item.status.toLowerCase().replace('_', ' ')}</Badge>
                {isExpanded ? <ChevronUp className="h-4 w-4 text-gray-400 flex-shrink-0" /> : <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />}
              </button>

              {isExpanded && (
                <div className="border-t border-gray-100 p-3 bg-gray-50 space-y-3">
                  {item.evidence && (
                    <p className="text-xs text-gray-600"><span className="font-medium">Evidence:</span> {item.evidence}</p>
                  )}
                  {item.notes && (
                    <p className="text-xs text-gray-600"><span className="font-medium">Notes:</span> {item.notes}</p>
                  )}
                  {item.reviewedBy && (
                    <p className="text-xs text-gray-400">Reviewed by {item.reviewedBy}</p>
                  )}

                  {canUpdate && item.status !== 'APPROVED' && item.status !== 'NOT_APPLICABLE' && (
                    <div className="space-y-2">
                      <textarea
                        value={evidenceMap[item.id] ?? ''}
                        onChange={e => setEvidenceMap(m => ({ ...m, [item.id]: e.target.value }))}
                        placeholder="Add evidence or notes..."
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={2}
                      />
                      <div className="flex gap-1.5">
                        <Button size="sm" onClick={() => handleUpdate(item.id, 'APPROVED')} disabled={loadingId === item.id}>
                          {loadingId === item.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                          Approve
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleUpdate(item.id, 'NOT_APPLICABLE')} disabled={loadingId === item.id}>
                          N/A
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleUpdate(item.id, 'FAILED')} disabled={loadingId === item.id}>
                          Fail
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
