'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { StepFormWrapper } from '@/components/project/StepFormWrapper'
import { Button } from '@/components/ui/button'
import { PlusCircle, Trash2 } from 'lucide-react'

interface DataSource { name: string; type: string; owner: string; location: string; volumeGB?: string }
interface Step { status: string; formData?: Record<string, unknown> | null; approver?: { name?: string } | null; approvedAt?: string | null }

const PII_TYPES = ['Name','Email','SSN','Financial','Health','Location','Biometric']
const LEGAL_BASIS = ['Consent','Contract','Legal Obligation','Legitimate Interest','Vital Interest','Public Task']
const LABELING    = ['Internal Team','Crowdsourcing','Expert Annotation','Semi-supervised','Not Required']

export default function DataPage() {
  const params = useParams<{ id: string }>()
  const [step, setStep] = useState<Step | null>(null)
  const [canApprove, setCanApprove] = useState(false)
  const [sources, setSources] = useState<DataSource[]>([{ name: '', type: 'Database', owner: '', location: '' }])
  const [form, setForm] = useState({
    estimatedTotalVolumeGB: '', dataQualityScore: '7', piiPresent: false,
    piiTypes: [] as string[], legalBasisForProcessing: 'Consent',
    dataRetentionMonths: '24', dataLineageDocumented: false,
    labelingRequired: false, labelingApproach: 'Not Required',
    syntheticDataAllowed: false, dataGovernanceApprovalObtained: false,
    featureEngineeringNotes: '',
  })

  const load = useCallback(async () => {
    const [projRes, sessRes] = await Promise.all([fetch(`/api/projects/${params.id}`), fetch('/api/auth/session')])
    const proj = await projRes.json() as { steps?: (Step & { stepNumber: number })[] }
    const sess = await sessRes.json() as { user?: { role?: string } }
    const s = proj.steps?.find(s => s.stepNumber === 5)
    if (s) {
      setStep(s)
      const fd = s.formData as Record<string, unknown> | null
      if (fd) {
        setForm(f => ({ ...f, ...fd, piiTypes: (fd.piiTypes as string[]) ?? [] }))
        if (fd.dataSources) setSources(fd.dataSources as DataSource[])
      }
    }
    setCanApprove(sess.user?.role === 'APPROVER' || sess.user?.role === 'ADMIN')
  }, [params.id])

  useEffect(() => { load() }, [load])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const togglePii = (val: string) =>
    setForm(f => ({ ...f, piiTypes: f.piiTypes.includes(val) ? f.piiTypes.filter(x => x !== val) : [...f.piiTypes, val] }))

  const updateSource = (i: number, k: keyof DataSource, v: string) =>
    setSources(s => s.map((src, j) => j === i ? { ...src, [k]: v } : src))

  return (
    <StepFormWrapper
      projectId={params.id} stepNumber={5} title="Step 5 — Data Readiness"
      description="Declare data sources, quality, privacy posture, and governance status."
      status={step?.status ?? 'PENDING'} approverName={step?.approver?.name} approvedAt={step?.approvedAt}
      canApprove={canApprove}
      onSave={async () => ({
        ...form,
        estimatedTotalVolumeGB: Number(form.estimatedTotalVolumeGB),
        dataQualityScore: Number(form.dataQualityScore),
        dataRetentionMonths: Number(form.dataRetentionMonths),
        dataSources: sources.map(s => ({ ...s, volumeGB: s.volumeGB ? Number(s.volumeGB) : undefined })),
      })}
      onReload={load}
    >
      {/* Data sources */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-gray-700">Data Sources</label>
          <Button type="button" size="sm" variant="outline" onClick={() => setSources(s => [...s, { name:'',type:'Database',owner:'',location:'' }])}>
            <PlusCircle className="h-3 w-3 mr-1" />Add Source
          </Button>
        </div>
        {sources.map((src, i) => (
          <div key={i} className="rounded-lg border border-gray-200 p-3 mb-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input value={src.name} onChange={e => updateSource(i,'name',e.target.value)} className="rounded border border-gray-300 px-2 py-1.5 text-xs" placeholder="Source name" />
              <select value={src.type} onChange={e => updateSource(i,'type',e.target.value)} className="rounded border border-gray-300 px-2 py-1.5 text-xs bg-white">
                {['Database','Data Warehouse','API','Files','Streaming','Third Party'].map(t => <option key={t}>{t}</option>)}
              </select>
              <input value={src.owner} onChange={e => updateSource(i,'owner',e.target.value)} className="rounded border border-gray-300 px-2 py-1.5 text-xs" placeholder="Data owner" />
              <input value={src.location} onChange={e => updateSource(i,'location',e.target.value)} className="rounded border border-gray-300 px-2 py-1.5 text-xs" placeholder="Location / path" />
            </div>
            {sources.length > 1 && (
              <button type="button" onClick={() => setSources(s => s.filter((_,j) => j !== i))} className="text-red-400 hover:text-red-600">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Total Volume (GB)</label>
          <input type="number" value={form.estimatedTotalVolumeGB} onChange={set('estimatedTotalVolumeGB')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Data Quality Score (1–10)</label>
          <div className="flex items-center gap-3">
            <input type="range" min={1} max={10} value={form.dataQualityScore} onChange={set('dataQualityScore')} className="flex-1" />
            <span className="text-sm font-bold text-gray-900 w-6">{form.dataQualityScore}</span>
          </div>
        </div>
      </div>

      <div>
        <label className="flex items-center gap-2 text-sm text-gray-700 mb-2">
          <input type="checkbox" checked={form.piiPresent} onChange={e => setForm(f => ({ ...f, piiPresent: e.target.checked }))} className="rounded border-gray-300 text-blue-600" />
          PII Present in dataset
        </label>
        {form.piiPresent && (
          <div className="flex flex-wrap gap-2 ml-6">
            {PII_TYPES.map(t => (
              <button key={t} type="button" onClick={() => togglePii(t)}
                className={`rounded-full px-3 py-1 text-xs border ${form.piiTypes.includes(t) ? 'bg-red-50 border-red-300 text-red-700' : 'border-gray-200 text-gray-500 bg-white hover:border-gray-300'}`}>
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Legal Basis for Processing</label>
          <select value={form.legalBasisForProcessing} onChange={set('legalBasisForProcessing')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white">
            {LEGAL_BASIS.map(b => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Data Retention (months)</label>
          <input type="number" value={form.dataRetentionMonths} onChange={set('dataRetentionMonths')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="24" />
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        {[
          { key: 'dataLineageDocumented',          label: 'Data lineage documented' },
          { key: 'labelingRequired',               label: 'Labeling required'        },
          { key: 'syntheticDataAllowed',            label: 'Synthetic data allowed'  },
          { key: 'dataGovernanceApprovalObtained', label: 'Data governance approval obtained' },
        ].map(({ key, label }) => (
          <label key={key} className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form[key as keyof typeof form] as boolean} onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))} className="rounded border-gray-300 text-blue-600" />
            {label}
          </label>
        ))}
      </div>

      {form.labelingRequired && (
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Labeling Approach</label>
          <select value={form.labelingApproach} onChange={set('labelingApproach')} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white">
            {LABELING.map(a => <option key={a}>{a}</option>)}
          </select>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Feature Engineering Notes</label>
        <textarea value={form.featureEngineeringNotes} onChange={set('featureEngineeringNotes')} rows={2} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Key features, transformations, or derived columns..." />
      </div>
    </StepFormWrapper>
  )
}
