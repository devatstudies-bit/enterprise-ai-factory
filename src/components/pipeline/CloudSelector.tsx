'use client'

import { cn } from '@/lib/utils'
import type { CloudProvider } from '@/types'

const CLOUD_TOOLS: Record<CloudProvider, { label: string; tools: string; color: string }> = {
  AWS:   { label: 'AWS',   tools: 'Bedrock, SageMaker, S3, CodePipeline, CloudWatch, IAM',     color: 'bg-orange-50 border-orange-300 text-orange-700' },
  Azure: { label: 'Azure', tools: 'AI Foundry, Azure OpenAI, DevOps, AKS, Monitor, Entra ID',  color: 'bg-blue-50 border-blue-300 text-blue-700'     },
  GCP:   { label: 'GCP',   tools: 'Vertex AI, BigQuery ML, Cloud Build, GKE, Cloud Ops, IAM', color: 'bg-green-50 border-green-300 text-green-700'   },
}

interface SelectorProps {
  selected: CloudProvider[]
  onChange: (selected: CloudProvider[]) => void
  disabled?: boolean
}

export function CloudSelector({ selected, onChange, disabled }: SelectorProps) {
  const toggle = (p: CloudProvider) => {
    if (disabled) return
    onChange(selected.includes(p) ? selected.filter(x => x !== p) : [...selected, p])
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        {(Object.keys(CLOUD_TOOLS) as CloudProvider[]).map(p => (
          <button
            key={p}
            type="button"
            onClick={() => toggle(p)}
            disabled={disabled}
            className={cn(
              'px-3 py-1.5 rounded-full text-sm border-2 transition-all font-medium',
              selected.includes(p)
                ? CLOUD_TOOLS[p].color
                : 'border-gray-200 text-gray-500 bg-white hover:border-gray-300',
              disabled && 'opacity-60 cursor-not-allowed'
            )}
          >
            {p}
          </button>
        ))}
      </div>
      {selected.length > 0 && (
        <div className="space-y-1">
          {selected.map(p => (
            <p key={p} className="text-xs text-gray-400">
              <span className="font-medium text-gray-600">{p}:</span> {CLOUD_TOOLS[p].tools}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

// Read-only chip display used in cards
export function CloudProviderChips({ providers }: { providers: string[] }) {
  return (
    <div className="flex gap-1 flex-wrap">
      {providers.map(p => (
        <span key={p} className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
          {p}
        </span>
      ))}
    </div>
  )
}
