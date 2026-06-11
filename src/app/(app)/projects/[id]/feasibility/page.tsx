'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { StepFormWrapper } from '@/components/project/StepFormWrapper'

interface Step { status: string; formData?: Record<string, unknown> | null; approver?: { name?: string } | null; approvedAt?: string | null }

export default function FeasibilityPage() {
  const params = useParams<{ id: string }>()
  const [step, setStep] = useState<Step | null>(null)
  const [canApprove, setCanApprove] = useState(false)
  const [form, setForm] = useState({
    technicalComplexity: 'Medium', dataAvailability: 'Partially Available',
    teamCapability: 'Needs Training', buildVsBuy: 'Build',
    vendorCandidates: '', existingIntegrations: '',
    engineeringEstimatePersonMonths: '', technicalDependencies: '',
    technicalRisks: '', pilotApproach: '', feasibilityScore: '7',
  })

  const load = useCallback(async () => {
    const [projRes, sessRes] = await Promise.all([fetch(`/api/projects/${params.id}`), fetch('/api/auth/session')])
    const proj = await projRes.json() as { steps?: (Step & { stepNumber: number })[] }
    const sess = await sessRes.json() as { user?: { role?: string } }
    const s = proj.steps?.find(s => s.stepNumber === 3)
    if (s) { setStep(s); const fd = s.formData as Record<string, string> | null; if (fd) setForm(f => ({ ...f, ...fd })) }
    setCanApprove(sess.user?.role === 'APPROVER' || sess.user?.role === 'ADMIN')
  }, [params.id])

  useEffect(() => { load() }, [load])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const sel = (k: string, opts: string[]) => (
    <select value={form[k as keyof typeof form]} onChange={set(k)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
      {opts.map(o => <option key={o}>{o}</option>)}
    </select>
  )

  return (
    <StepFormWrapper
      projectId={params.id} stepNumber={3} title="Step 3 — Feasibility"
      description="Assess technical complexity, data availability, and team readiness."
      status={step?.status ?? 'PENDING'} approverName={step?.approver?.name} approvedAt={step?.approvedAt}
      canApprove={canApprove}
      onSave={async () => ({
        ...form,
        vendorCandidates:   form.vendorCandidates.split(',').map(s => s.trim()).filter(Boolean),
        existingIntegrations: form.existingIntegrations.split(',').map(s => s.trim()).filter(Boolean),
        engineeringEstimatePersonMonths: Number(form.engineeringEstimatePersonMonths),
        feasibilityScore: Number(form.feasibilityScore),
      })}
      onReload={load}
    >
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Technical Complexity</label>{sel('technicalComplexity',['Low','Medium','High','Very High'])}</div>
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Data Availability</label>{sel('dataAvailability',['Available Now','Partially Available','Needs Collection','Unknown'])}</div>
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Team Capability</label>{sel('teamCapability',['Fully Capable','Needs Training','Needs Hire','Needs Partner'])}</div>
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Build / Buy / Hybrid</label>{sel('buildVsBuy',['Build','Buy','Hybrid'])}</div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Vendor Candidates (comma-separated)</label>
          <input value={form.vendorCandidates} onChange={set('vendorCandidates')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="OpenAI, Cohere, AWS Bedrock" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Engineering Estimate (person-months)</label>
          <input type="number" value={form.engineeringEstimatePersonMonths} onChange={set('engineeringEstimatePersonMonths')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="6" />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Technical Dependencies</label>
        <textarea value={form.technicalDependencies} onChange={set('technicalDependencies')} rows={2} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Data warehouse migration, API gateway upgrade..." />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Technical Risks</label>
        <textarea value={form.technicalRisks} onChange={set('technicalRisks')} rows={2} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Data quality gaps, model accuracy uncertainty..." />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Pilot Approach</label>
        <textarea value={form.pilotApproach} onChange={set('pilotApproach')} rows={2} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Run a 4-week shadow mode test against the existing rule engine..." />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Feasibility Score (1–10)</label>
        <div className="flex items-center gap-3">
          <input type="range" min={1} max={10} value={form.feasibilityScore} onChange={set('feasibilityScore')} className="flex-1" />
          <span className="text-sm font-bold text-gray-900 w-6">{form.feasibilityScore}</span>
        </div>
      </div>
    </StepFormWrapper>
  )
}
