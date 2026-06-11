'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PlusCircle, Loader2 } from 'lucide-react'

interface ValueMetric {
  id: string
  metricName:    string
  baselineValue: number
  targetValue:   number
  currentValue?: number | null
  unit:          string
  period?:       string | null
}

interface Props {
  projectId:    string
  valueMetrics: ValueMetric[]
}

function RealizationBar({ baseline, target, current, unit }: { baseline: number; target: number; current?: number | null; unit: string }) {
  const achieved = current != null && target !== baseline
    ? Math.min(100, Math.max(0, ((current - baseline) / (target - baseline)) * 100))
    : null

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>Baseline: {baseline.toLocaleString()} {unit}</span>
        <span>Target: {target.toLocaleString()} {unit}</span>
      </div>
      <div className="relative h-2 w-full rounded-full bg-gray-100 overflow-hidden">
        {achieved != null && (
          <div
            className="absolute h-full bg-green-500 rounded-full transition-all"
            style={{ width: `${achieved}%` }}
          />
        )}
      </div>
      {current != null && (
        <p className="text-xs text-gray-600">
          Current: <span className="font-semibold">{current.toLocaleString()} {unit}</span>
          {achieved != null && <span className="ml-2 text-green-600 font-medium">({achieved.toFixed(0)}% of target)</span>}
        </p>
      )}
    </div>
  )
}

export function CostPanel({ projectId, valueMetrics }: Props) {
  const [adding, setAdding]     = useState(false)
  const [loading, setLoading]   = useState(false)
  const [form, setForm] = useState({ metricName: '', baselineValue: '', targetValue: '', currentValue: '', unit: '', period: '' })

  const handleAdd = async () => {
    setLoading(true)
    try {
      await fetch(`/api/monitoring/${projectId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metricName:    form.metricName,
          baselineValue: Number(form.baselineValue),
          targetValue:   Number(form.targetValue),
          currentValue:  form.currentValue ? Number(form.currentValue) : undefined,
          unit:          form.unit,
          period:        form.period || undefined,
        }),
      })
      setAdding(false)
      setForm({ metricName: '', baselineValue: '', targetValue: '', currentValue: '', unit: '', period: '' })
      window.location.reload()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Value Realization</CardTitle>
          {!adding && (
            <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
              <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
              Add Metric
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {valueMetrics.length === 0 && !adding && (
          <p className="text-sm text-gray-400 text-center py-4">No value metrics tracked yet.</p>
        )}

        {valueMetrics.map(m => (
          <div key={m.id} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-gray-900">{m.metricName}</p>
              {m.period && <span className="text-xs text-gray-400">{m.period}</span>}
            </div>
            <RealizationBar baseline={m.baselineValue} target={m.targetValue} current={m.currentValue} unit={m.unit} />
          </div>
        ))}

        {adding && (
          <div className="rounded-lg border border-dashed border-gray-300 p-4 space-y-3">
            <p className="text-sm font-medium text-gray-700">Add Value Metric</p>
            {[
              { key: 'metricName',    label: 'Metric name',      placeholder: 'Cost savings' },
              { key: 'unit',          label: 'Unit',             placeholder: 'USD / month' },
              { key: 'baselineValue', label: 'Baseline value',   placeholder: '100000' },
              { key: 'targetValue',   label: 'Target value',     placeholder: '75000'  },
              { key: 'currentValue',  label: 'Current value',    placeholder: '90000 (optional)' },
              { key: 'period',        label: 'Period',           placeholder: '2026-Q1 (optional)' },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label className="block text-xs font-medium text-gray-600 mb-0.5">{label}</label>
                <input
                  value={form[key as keyof typeof form]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  placeholder={placeholder}
                  className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <Button size="sm" onClick={handleAdd} disabled={loading}>
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
