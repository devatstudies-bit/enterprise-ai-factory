'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { StepFormWrapper } from '@/components/project/StepFormWrapper'

interface Step { status: string; formData?: Record<string, unknown> | null; approver?: { name?: string } | null; approvedAt?: string | null }

const DRIVERS  = ['Cost Reduction','Revenue Growth','Risk Reduction','Efficiency Gain','Customer Experience','Compliance']
const MONTHS   = [3,6,12,18,24]

export default function ValuePage() {
  const params = useParams<{ id: string }>()
  const [step, setStep] = useState<Step | null>(null)
  const [canApprove, setCanApprove] = useState(false)
  const [form, setForm] = useState({
    primaryValueDriver: 'Cost Reduction', baselineMetricName: '', baselineValue: '', baselineUnit: '',
    targetValue: '', expectedROIPercent: '', timeToValueMonths: '12', successCriteria: '',
    measurementApproach: '', kvpStatements: '',
  })

  const load = useCallback(async () => {
    const [projRes, sessRes] = await Promise.all([fetch(`/api/projects/${params.id}`), fetch('/api/auth/session')])
    const proj = await projRes.json() as { steps?: (Step & { stepNumber: number })[] }
    const sess = await sessRes.json() as { user?: { role?: string } }
    const s = proj.steps?.find(s => s.stepNumber === 2)
    if (s) { setStep(s); const fd = s.formData as Record<string, string> | null; if (fd) setForm(f => ({ ...f, ...fd })) }
    setCanApprove(sess.user?.role === 'APPROVER' || sess.user?.role === 'ADMIN')
  }, [params.id])

  useEffect(() => { load() }, [load])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <StepFormWrapper
      projectId={params.id} stepNumber={2} title="Step 2 — Value Hypothesis"
      description="Define measurable business value and how success will be tracked."
      status={step?.status ?? 'PENDING'} approverName={step?.approver?.name} approvedAt={step?.approvedAt}
      canApprove={canApprove}
      onSave={async () => ({
        ...form, baselineValue: Number(form.baselineValue), targetValue: Number(form.targetValue),
        expectedROIPercent: Number(form.expectedROIPercent), timeToValueMonths: Number(form.timeToValueMonths),
        kvpStatements: form.kvpStatements.split('\n').filter(Boolean),
      })}
      onReload={load}
    >
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Primary Value Driver</label>
        <select value={form.primaryValueDriver} onChange={set('primaryValueDriver')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          {DRIVERS.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Metric Name</label>
          <input value={form.baselineMetricName} onChange={set('baselineMetricName')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Annual processing cost" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Baseline Value</label>
          <input type="number" value={form.baselineValue} onChange={set('baselineValue')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="100000" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Unit</label>
          <input value={form.baselineUnit} onChange={set('baselineUnit')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="USD/month" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Target Value</label>
          <input type="number" value={form.targetValue} onChange={set('targetValue')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="70000" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Expected ROI (%)</label>
          <input type="number" value={form.expectedROIPercent} onChange={set('expectedROIPercent')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="30" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Time to Value (months)</label>
          <select value={form.timeToValueMonths} onChange={set('timeToValueMonths')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white">
            {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Success Criteria</label>
        <textarea value={form.successCriteria} onChange={set('successCriteria')} rows={2} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="e.g. Reduce processing time by 30% with 90% accuracy" />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Measurement Approach</label>
        <textarea value={form.measurementApproach} onChange={set('measurementApproach')} rows={2} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="How will you measure the metric?" />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Key Value Propositions (one per line)</label>
        <textarea value={form.kvpStatements} onChange={set('kvpStatements')} rows={3} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Reduces manual review effort by 80%&#10;Increases processing speed 5x&#10;Eliminates $40k/yr in contractor spend" />
      </div>
    </StepFormWrapper>
  )
}
