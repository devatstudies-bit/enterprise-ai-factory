import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ShieldCheck, Calendar } from 'lucide-react'
import { formatDate } from '@/lib/utils'

interface AiRegistryEntry {
  registryId: string
  riskTier:   string
  modelType:  string
  aiPattern:  string
  dataOwner:  string
  createdAt:  string
  deployedAt?: string | null
}

const RISK_TIER_COLORS: Record<string, string> = {
  'Tier1-Critical': 'bg-red-100 text-red-700 border-red-200',
  'Tier2-High':     'bg-orange-100 text-orange-700 border-orange-200',
  'Tier3-Medium':   'bg-yellow-100 text-yellow-700 border-yellow-200',
  'Tier4-Low':      'bg-green-100 text-green-700 border-green-200',
}

export function AiRegistryCard({ entry }: { entry: AiRegistryEntry }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-purple-600" />
          <CardTitle>AI Registry</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 mb-4">
          <div>
            <p className="text-lg font-bold text-gray-900 font-mono">{entry.registryId}</p>
            <p className="text-xs text-gray-400">Registry ID</p>
          </div>
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ml-auto ${RISK_TIER_COLORS[entry.riskTier] ?? 'bg-gray-100 text-gray-600'}`}>
            {entry.riskTier}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          {[
            { label: 'Model Type', value: entry.modelType },
            { label: 'AI Pattern', value: entry.aiPattern },
            { label: 'Data Owner', value: entry.dataOwner },
            { label: 'Registered',  value: formatDate(entry.createdAt) },
          ].map(({ label, value }) => (
            <div key={label}>
              <p className="text-xs font-medium text-gray-400">{label}</p>
              <p className="text-sm font-medium text-gray-900 mt-0.5 capitalize">{value.replace(/-/g, ' ')}</p>
            </div>
          ))}

          {entry.deployedAt && (
            <div className="col-span-2 flex items-center gap-1.5 text-green-700 bg-green-50 rounded-md px-3 py-2">
              <Calendar className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">Deployed {formatDate(entry.deployedAt)}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
