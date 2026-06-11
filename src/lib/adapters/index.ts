import type { CloudProvider, CloudAdapter } from '@/types'
import { MockAdapter } from './mock'
import { AWSAdapter } from './aws'
import { AzureAdapter } from './azure'
import { GCPAdapter } from './gcp'

export function getAdapter(provider: CloudProvider): CloudAdapter {
  if (process.env.MOCK_ADAPTERS === 'true') return new MockAdapter()

  switch (provider) {
    case 'AWS':   return new AWSAdapter()
    case 'Azure': return new AzureAdapter()
    case 'GCP':   return new GCPAdapter()
    default: throw new Error(`Unknown cloud provider: ${provider}`)
  }
}

export async function runAcrossProviders<T>(
  providers: CloudProvider[],
  fn: (adapter: CloudAdapter, provider: CloudProvider) => Promise<T>
): Promise<Record<string, T>> {
  const results = await Promise.all(
    providers.map(async p => [p, await fn(getAdapter(p), p)] as [CloudProvider, T])
  )
  return Object.fromEntries(results)
}
