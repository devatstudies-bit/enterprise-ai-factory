import { Queue, QueueEvents } from 'bullmq'
import type { BullJobPayload } from '@/types'

const connection = {
  url: process.env.REDIS_URL ?? 'redis://localhost:6379',
}

export const PIPELINE_QUEUE = 'pipeline'

// Lazy singletons — only connect to Redis when first enqueue/subscribe is called.
let _queue: Queue<BullJobPayload> | null = null
let _queueEvents: QueueEvents | null = null

export function getPipelineQueue(): Queue<BullJobPayload> {
  if (!_queue) {
    _queue = new Queue<BullJobPayload>(PIPELINE_QUEUE, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 200 },
      },
    })
  }
  return _queue
}

export function getPipelineQueueEvents(): QueueEvents {
  if (!_queueEvents) {
    _queueEvents = new QueueEvents(PIPELINE_QUEUE, { connection })
  }
  return _queueEvents
}

export async function enqueuePipelineRun(payload: BullJobPayload): Promise<string> {
  const job = await getPipelineQueue().add('run', payload, {
    jobId: payload.runId,
  })
  return job.id!
}
