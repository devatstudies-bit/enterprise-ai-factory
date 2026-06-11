'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/TopBar'
import { CloudSelector } from '@/components/pipeline/CloudSelector'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { CloudProvider } from '@/types'

const DOMAINS = ['HEALTHCARE','FINANCE','OPERATIONS','HR','MARKETING','CUSTOMER_SERVICE','SUPPLY_CHAIN','OTHER']
const PRIORITIES = ['CRITICAL','HIGH','MEDIUM','LOW']

export default function NewProjectPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [cloudStack, setCloudStack] = useState<CloudProvider[]>(['AWS'])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const body = {
      name:             fd.get('name'),
      domain:           fd.get('domain'),
      priority:         fd.get('priority'),
      businessOwner:    fd.get('businessOwner'),
      technicalOwner:   fd.get('technicalOwner'),
      problemStatement: fd.get('problemStatement'),
      expectedOutcome:  fd.get('expectedOutcome'),
      cloudStack,
    }

    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json() as { error?: { fieldErrors?: Record<string, string[]> } | string }
        const msg = typeof data.error === 'string' ? data.error : JSON.stringify(data.error?.fieldErrors ?? data.error)
        throw new Error(msg)
      }
      const project = await res.json() as { id: string }
      router.push(`/projects/${project.id}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="border-b border-gray-100 bg-white px-6 py-4 flex items-center gap-3">
        <Link href="/" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-sm font-semibold text-gray-900">New AI Project</h1>
      </div>

      <div className="p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
          )}

          <Card>
            <CardHeader><CardTitle>Project Identity</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Field name="name" label="Project Name" placeholder="Customer Churn Predictor" required />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Domain</label>
                  <select name="domain" required className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {DOMAINS.map(d => <option key={d} value={d}>{d.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Priority</label>
                  <select name="priority" required className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field name="businessOwner"  label="Business Owner"  placeholder="Jane Smith"     required />
                <Field name="technicalOwner" label="Technical Owner" placeholder="John Doe"       required />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Problem Statement</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Problem Statement <span className="text-red-500">*</span></label>
                <textarea
                  name="problemStatement"
                  required
                  minLength={50}
                  rows={4}
                  placeholder="Describe the business problem this AI solution will address (minimum 50 characters)..."
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Expected Outcome <span className="text-red-500">*</span></label>
                <textarea
                  name="expectedOutcome"
                  required
                  minLength={20}
                  rows={3}
                  placeholder="What does success look like?"
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Cloud Infrastructure</CardTitle></CardHeader>
            <CardContent>
              <CloudSelector selected={cloudStack} onChange={setCloudStack} />
            </CardContent>
          </Card>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" disabled={loading || cloudStack.length === 0}>
              {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating...</> : 'Create Project'}
            </Button>
            <Link href="/"><Button type="button" variant="outline">Cancel</Button></Link>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({ name, label, placeholder, required }: { name: string; label: string; placeholder: string; required?: boolean }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        id={name}
        name={name}
        required={required}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  )
}
