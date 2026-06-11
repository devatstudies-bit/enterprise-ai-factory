'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { StepFormWrapper } from '@/components/project/StepFormWrapper'

interface IntakeStep { status: string; formData?: Record<string, unknown> | null; approver?: { name?: string } | null; approvedAt?: string | null }

const DOMAINS    = ['HEALTHCARE','FINANCE','OPERATIONS','HR','MARKETING','CUSTOMER_SERVICE','SUPPLY_CHAIN','OTHER']
const PRIORITIES = ['CRITICAL','HIGH','MEDIUM','LOW']
const TIMELINES  = ['1-3 months','3-6 months','6-12 months','12+ months']

export default function IntakePage() {
  const params  = useParams<{ id: string }>()
  const router  = useRouter()
  const [step, setStep] = useState<IntakeStep | null>(null)
  const [form, setForm] = useState({ domain: 'OTHER', priority: 'MEDIUM', businessOwner: '', technicalOwner: '', problemStatement: '', expectedOutcome: '', stakeholders: '', estimatedTimeline: '6-12 months', estimatedBudgetUSD: '' })
  const [canApprove, setCanApprove] = useState(false)

  const load = useCallback(async () => {
    const [projRes, sessionRes] = await Promise.all([fetch(`/api/projects/${params.id}`), fetch('/api/auth/session')])
    const proj = await projRes.json() as { steps?: IntakeStep[] }
    const sess = await sessionRes.json() as { user?: { role?: string } }
    const intakeStep = proj.steps?.find((s: IntakeStep & { stepNumber?: number }) => (s as { stepNumber?: number }).stepNumber === 1)
    if (intakeStep) {
      setStep(intakeStep)
      const fd = intakeStep.formData as Record<string, string> | null | undefined
      if (fd) setForm(f => ({ ...f, ...fd }))
    }
    setCanApprove(sess.user?.role === 'APPROVER' || sess.user?.role === 'ADMIN')
  }, [params.id])

  useEffect(() => { load() }, [load])

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }))

  return (
    <StepFormWrapper
      projectId={params.id} stepNumber={1} title="Step 1 — Intake" status={step?.status ?? 'PENDING'}
      description="Capture the project identity and problem statement."
      approverName={step?.approver?.name} approvedAt={step?.approvedAt}
      canApprove={canApprove}
      onSave={async () => ({ ...form, stakeholders: form.stakeholders.split(',').map(s => s.trim()).filter(Boolean) })}
      onReload={load}
    >
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Domain</label>
          <select value={form.domain} onChange={set('domain')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {DOMAINS.map(d => <option key={d} value={d}>{d.replace('_', ' ')}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Priority</label>
          <select value={form.priority} onChange={set('priority')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Business Owner</label>
          <input value={form.businessOwner} onChange={set('businessOwner')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Jane Smith" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Technical Owner</label>
          <input value={form.technicalOwner} onChange={set('technicalOwner')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="John Doe" />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Problem Statement</label>
        <textarea value={form.problemStatement} onChange={set('problemStatement')} rows={4} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Describe the business problem (min 50 characters)..." />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Expected Outcome</label>
        <textarea value={form.expectedOutcome} onChange={set('expectedOutcome')} rows={3} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="What does success look like?" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Estimated Timeline</label>
          <select value={form.estimatedTimeline} onChange={set('estimatedTimeline')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {TIMELINES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Est. Budget (USD, optional)</label>
          <input type="number" value={form.estimatedBudgetUSD} onChange={set('estimatedBudgetUSD')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="150000" />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Stakeholders (comma-separated)</label>
        <input value={form.stakeholders} onChange={set('stakeholders')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Product, Legal, Compliance, Engineering" />
      </div>
    </StepFormWrapper>
  )
}
