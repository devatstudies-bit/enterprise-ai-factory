'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Loader2, Play } from 'lucide-react'
import { useRouter } from 'next/navigation'

export function TriggerPipelineButton({ projectId }: { projectId: string }) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleTrigger = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/trigger`, { method: 'POST' })
      if (!res.ok) {
        const data = await res.json() as { error: string }
        alert(data.error)
        return
      }
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button onClick={handleTrigger} disabled={loading}>
      {loading
        ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Starting...</>
        : <><Play    className="h-4 w-4 mr-2" />Trigger Pipeline</>
      }
    </Button>
  )
}
