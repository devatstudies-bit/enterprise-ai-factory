'use client'

import { useState } from 'react'
import { AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { LiveMetrics } from '@/services/monitoringService'

interface Alert {
  id: string
  severity: 'critical' | 'warning' | 'info'
  message: string
  timestamp: string
}

function buildAlerts(metrics: LiveMetrics): Alert[] {
  const alerts: Alert[] = []
  const now = new Date().toISOString()

  if (metrics.dataDriftScore > 0.6) {
    alerts.push({ id: 'drift-critical', severity: 'critical', message: `Data drift score ${(metrics.dataDriftScore * 100).toFixed(1)}% exceeds critical threshold (60%)`, timestamp: now })
  } else if (metrics.dataDriftScore > 0.3) {
    alerts.push({ id: 'drift-warning', severity: 'warning', message: `Data drift score ${(metrics.dataDriftScore * 100).toFixed(1)}% exceeds warning threshold (30%)`, timestamp: now })
  }

  if (metrics.modelAccuracy < 0.75) {
    alerts.push({ id: 'acc-critical', severity: 'critical', message: `Model accuracy ${(metrics.modelAccuracy * 100).toFixed(1)}% is below minimum threshold (75%)`, timestamp: now })
  }

  if (metrics.latencyP95Ms > 500) {
    alerts.push({ id: 'latency-warning', severity: 'warning', message: `p95 latency ${metrics.latencyP95Ms}ms exceeds SLA (500ms)`, timestamp: now })
  }

  if (metrics.errorRate > 0.05) {
    alerts.push({ id: 'error-critical', severity: 'critical', message: `Error rate ${(metrics.errorRate * 100).toFixed(2)}% exceeds threshold (5%)`, timestamp: now })
  }

  if (alerts.length === 0) {
    alerts.push({ id: 'healthy', severity: 'info', message: 'All metrics within healthy thresholds', timestamp: now })
  }

  return alerts
}

const SEVERITY_STYLE: Record<string, { bg: string; icon: React.ReactNode; text: string }> = {
  critical: { bg: 'bg-red-50 border-red-200',    icon: <AlertTriangle className="h-4 w-4 text-red-500"    />, text: 'text-red-800'   },
  warning:  { bg: 'bg-amber-50 border-amber-200', icon: <AlertTriangle className="h-4 w-4 text-amber-500"  />, text: 'text-amber-800' },
  info:     { bg: 'bg-green-50 border-green-200', icon: <CheckCircle   className="h-4 w-4 text-green-500"  />, text: 'text-green-800' },
}

export function DriftAlerts({ metrics }: { metrics: LiveMetrics | null }) {
  if (!metrics) return null

  const alerts = buildAlerts(metrics)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Alerts</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {alerts.map(alert => {
          const style = SEVERITY_STYLE[alert.severity]
          return (
            <div key={alert.id} className={`flex items-start gap-2.5 rounded-lg border p-3 ${style.bg}`}>
              <div className="mt-0.5 flex-shrink-0">{style.icon}</div>
              <p className={`text-sm ${style.text}`}>{alert.message}</p>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
