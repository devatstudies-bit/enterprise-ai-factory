'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { StepFormWrapper } from '@/components/project/StepFormWrapper'

interface Step { status: string; formData?: Record<string, unknown> | null; approver?: { name?: string } | null; approvedAt?: string | null }

const BIAS_AREAS   = ['Race','Gender','Age','Disability','Geography','Socioeconomic','None']
const REG_FRAMEWORKS = ['GDPR','CCPA','HIPAA','SOX','PCI-DSS','EU AI Act','None']

export default function RiskPage() {
  const params = useParams<{ id: string }>()
  const [step, setStep] = useState<Step | null>(null)
  const [canApprove, setCanApprove] = useState(false)
  const [form, setForm] = useState({
    riskTier: 'Tier3-Medium', impactedPopulation: '100-1000',
    decisionReversibility: 'Fully Reversible', humanOversightLevel: 'Human in Loop',
    biasRiskAreas: [] as string[], regulatoryFrameworks: [] as string[],
    explainabilityRequired: false, adversarialRiskAssessed: false,
    riskMitigationPlan: '', residualRiskAcceptance: 'Acceptable',
    approvalRequiredFrom: '',
  })

  const load = useCallback(async () => {
    const [projRes, sessRes] = await Promise.all([fetch(`/api/projects/${params.id}`), fetch('/api/auth/session')])
    const proj = await projRes.json() as { steps?: (Step & { stepNumber: number })[] }
    const sess = await sessRes.json() as { user?: { role?: string } }
    const s = proj.steps?.find(s => s.stepNumber === 4)
    if (s) {
      setStep(s)
      const fd = s.formData as Record<string, unknown> | null
      if (fd) setForm(f => ({ ...f, ...fd, biasRiskAreas: (fd.biasRiskAreas as string[]) ?? [], regulatoryFrameworks: (fd.regulatoryFrameworks as string[]) ?? [] }))
    }
    setCanApprove(sess.user?.role === 'APPROVER' || sess.user?.role === 'ADMIN')
  }, [params.id])

  useEffect(() => { load() }, [load])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const toggleArr = (key: 'biasRiskAreas' | 'regulatoryFrameworks', val: string) =>
    setForm(f => ({ ...f, [key]: f[key].includes(val) ? f[key].filter(x => x !== val) : [...f[key], val] }))

  const checkbox = (key: string) => (
    <label className="flex items-center gap-2 text-sm text-gray-700">
      <input type="checkbox" checked={form[key as keyof typeof form] as boolean}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))}
        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
      />
    </label>
  )

  return (
    <StepFormWrapper
      projectId={params.id} stepNumber={4} title="Step 4 — Risk Classification"
      description="Classify the AI system risk level and document mitigations."
      status={step?.status ?? 'PENDING'} approverName={step?.approver?.name} approvedAt={step?.approvedAt}
      canApprove={canApprove}
      onSave={async () => ({ ...form, approvalRequiredFrom: form.approvalRequiredFrom.split(',').map(s => s.trim()).filter(Boolean) })}
      onReload={load}
    >
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Risk Tier</label>
          <select value={form.riskTier} onChange={set('riskTier')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['Tier1-Critical','Tier2-High','Tier3-Medium','Tier4-Low'].map(t => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Impacted Population</label>
          <select value={form.impactedPopulation} onChange={set('impactedPopulation')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['<100','100-1000','1000-10000','>10000'].map(v => <option key={v}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Decision Reversibility</label>
          <select value={form.decisionReversibility} onChange={set('decisionReversibility')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['Fully Reversible','Partially Reversible','Irreversible'].map(v => <option key={v}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Human Oversight Level</label>
          <select value={form.humanOversightLevel} onChange={set('humanOversightLevel')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['Full Human Control','Human in Loop','Human on Loop','Fully Automated'].map(v => <option key={v}>{v}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-2">Bias Risk Areas</label>
        <div className="flex flex-wrap gap-2">
          {BIAS_AREAS.map(a => (
            <button key={a} type="button" onClick={() => toggleArr('biasRiskAreas', a)}
              className={`rounded-full px-3 py-1 text-xs border transition-colors ${form.biasRiskAreas.includes(a) ? 'bg-red-50 border-red-300 text-red-700' : 'border-gray-200 text-gray-500 bg-white hover:border-gray-300'}`}>
              {a}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-2">Regulatory Frameworks</label>
        <div className="flex flex-wrap gap-2">
          {REG_FRAMEWORKS.map(r => (
            <button key={r} type="button" onClick={() => toggleArr('regulatoryFrameworks', r)}
              className={`rounded-full px-3 py-1 text-xs border transition-colors ${form.regulatoryFrameworks.includes(r) ? 'bg-blue-50 border-blue-300 text-blue-700' : 'border-gray-200 text-gray-500 bg-white hover:border-gray-300'}`}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={form.explainabilityRequired} onChange={e => setForm(f => ({ ...f, explainabilityRequired: e.target.checked }))} className="rounded border-gray-300 text-blue-600" />
          Explainability Required
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={form.adversarialRiskAssessed} onChange={e => setForm(f => ({ ...f, adversarialRiskAssessed: e.target.checked }))} className="rounded border-gray-300 text-blue-600" />
          Adversarial Risk Assessed
        </label>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Risk Mitigation Plan</label>
        <textarea value={form.riskMitigationPlan} onChange={set('riskMitigationPlan')} rows={3} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Describe controls, guardrails, and fallback mechanisms..." />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Residual Risk Acceptance</label>
          <select value={form.residualRiskAcceptance} onChange={set('residualRiskAcceptance')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['Acceptable','Requires Monitoring','Unacceptable'].map(v => <option key={v}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Additional Approvals Required (comma-separated)</label>
          <input value={form.approvalRequiredFrom} onChange={set('approvalRequiredFrom')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Legal, CISO, DPO" />
        </div>
      </div>
    </StepFormWrapper>
  )
}
