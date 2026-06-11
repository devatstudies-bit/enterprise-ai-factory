'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { TrendingUp, TrendingDown, Activity, DollarSign, AlertTriangle, Zap } from 'lucide-react'
import type { LiveMetrics } from '@/services/monitoringService'

function MetricTile({
  label, value, unit, icon: Icon, color, trend
}: {
  label: string
  value: string
  unit?: string
  icon: React.ElementType
  color: string
  trend?: 'up' | 'down' | null
}) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 mb-1">{label}</p>
            <p className="text-2xl font-bold text-gray-900">
              {value}<span className="text-sm font-normal text-gray-400 ml-1">{unit}</span>
            </p>
          </div>
          <div className={`rounded-full p-2 ${color}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        {trend && (
          <div className="mt-2 flex items-center gap-1">
            {trend === 'up'
              ? <TrendingUp className="h-3.5 w-3.5 text-green-500" />
              : <TrendingDown className="h-3.5 w-3.5 text-red-500" />}
            <span className={`text-xs font-medium ${trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
              vs last 24h
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function MetricsGrid({ projectId }: { projectId: string }) {
  const [metrics, setMetrics] = useState<LiveMetrics | null>(null)

  useEffect(() => {
    const load = async () => {
      const res = await fetch(`/api/monitoring/${projectId}`)
      const data = await res.json() as { metrics: LiveMetrics | null }
      setMetrics(data.metrics)
    }
    load()
    const interval = setInterval(load, 30_000)
    return () => clearInterval(interval)
  }, [projectId])

  if (!metrics) return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i}><CardContent className="pt-5 h-24 animate-pulse bg-gray-50 rounded-xl" /></Card>
      ))}
    </div>
  )

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      <MetricTile label="Prediction Volume" value={metrics.predictionVolume.toLocaleString()} unit="/hr" icon={Activity} color="bg-blue-100 text-blue-700" trend="up" />
      <MetricTile label="Latency p95"       value={metrics.latencyP95Ms.toString()}           unit="ms"  icon={Zap}      color="bg-purple-100 text-purple-700" />
      <MetricTile label="Data Drift Score"  value={(metrics.dataDriftScore * 100).toFixed(1)} unit="%"   icon={AlertTriangle} color={metrics.dataDriftScore > 0.3 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'} />
      <MetricTile label="Model Accuracy"    value={(metrics.modelAccuracy  * 100).toFixed(1)} unit="%"   icon={TrendingUp} color="bg-green-100 text-green-700" trend="up" />
      <MetricTile label="Error Rate"        value={(metrics.errorRate      * 100).toFixed(2)} unit="%"   icon={AlertTriangle} color="bg-amber-100 text-amber-700" />
      <MetricTile label="Monthly Cost"      value={`$${metrics.monthlyCostUSD.toLocaleString()}`} unit="" icon={DollarSign} color="bg-gray-100 text-gray-700" />
    </div>
  )
}
