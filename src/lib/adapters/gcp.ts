import { execSync } from 'child_process'
import path from 'path'
import type { CloudAdapter, CloudAdapterConfig, AdapterResult } from '@/types'

export class GCPAdapter implements CloudAdapter {

  async provisionInfrastructure(config: CloudAdapterConfig): Promise<AdapterResult> {
    const tfDir = path.join(process.cwd(), 'terraform/modules/gcp')
    const vars = [
      `-var="project_name=${config.projectName}"`,
      `-var="project_id=${config.projectId}"`,
      `-var="region=${config.region}"`,
      `-var="risk_tier=${config.riskTier}"`,
      `-var="gcp_project=${process.env.GCP_PROJECT_ID ?? ''}"`,
    ].join(' ')

    if (process.env.TERRAFORM_DRY_RUN === 'true') {
      execSync(`terraform -chdir=${tfDir} init -input=false`, { stdio: 'pipe' })
      execSync(`terraform -chdir=${tfDir} plan ${vars} -out=tfplan`, { stdio: 'pipe' })
      return { success: true, outputs: { dryRun: 'true' } }
    }

    execSync(`terraform -chdir=${tfDir} init -input=false`, { stdio: 'pipe' })
    execSync(`terraform -chdir=${tfDir} apply ${vars} -auto-approve`, { stdio: 'pipe' })

    const outputRaw = execSync(`terraform -chdir=${tfDir} output -json`, { stdio: 'pipe' }).toString()
    const tf = JSON.parse(outputRaw) as Record<string, { value: string }>

    return {
      success: true,
      outputs: {
        vertexAiEndpoint:   tf.vertex_ai_endpoint?.value ?? '',
        gcsBucketName:      tf.gcs_bucket_name?.value ?? '',
        artifactRegistryUrl: tf.artifact_registry_url?.value ?? '',
        serviceAccountEmail: tf.service_account_email?.value ?? '',
      },
    }
  }

  async createRepository(config: CloudAdapterConfig): Promise<AdapterResult> {
    const org   = process.env.GITHUB_ORG
    const token = process.env.GITHUB_TOKEN
    if (!org || !token) {
      return { success: false, outputs: {}, errorMessage: 'GITHUB_ORG or GITHUB_TOKEN not set' }
    }

    const res = await fetch(`https://api.github.com/orgs/${org}/repos`, {
      method:  'POST',
      headers: { Authorization: `token ${token}`, 'Content-Type': 'application/json', Accept: 'application/vnd.github+json' },
      body:    JSON.stringify({ name: config.projectName, private: true, description: `AI Factory GCP — ${config.projectName}` }),
    })

    if (!res.ok) {
      const err = await res.text()
      return { success: false, outputs: {}, errorMessage: err }
    }

    const repo = await res.json() as { html_url: string; clone_url: string; default_branch: string }
    return {
      success: true,
      outputs: {
        repoUrl:       repo.html_url,
        cloneUrl:      repo.clone_url,
        defaultBranch: repo.default_branch,
      },
    }
  }

  async setupCICD(config: CloudAdapterConfig): Promise<AdapterResult> {
    const org   = process.env.GITHUB_ORG
    const token = process.env.GITHUB_TOKEN
    if (!org || !token) {
      return { success: false, outputs: {}, errorMessage: 'GITHUB_ORG or GITHUB_TOKEN not set' }
    }

    return {
      success: true,
      outputs: {
        pipelineUrl:          `https://github.com/${org}/${config.projectName}/actions`,
        stagingEnvironment:   `${config.projectName}-staging`,
        productionEnvironment: `${config.projectName}-production`,
        cloudBuildTriggerUrl:  `https://console.cloud.google.com/cloud-build/triggers`,
      },
    }
  }

  async wireMonitoring(config: CloudAdapterConfig, provider: 'grafana' | 'datadog' | 'both'): Promise<AdapterResult> {
    const outputs: Record<string, string> = {}

    if (provider === 'grafana' || provider === 'both') {
      const grafanaUrl = process.env.GRAFANA_URL
      const grafanaKey = process.env.GRAFANA_API_KEY
      if (grafanaUrl && grafanaKey) {
        const template = await import('@/lib/monitoring-templates/grafana.json')
        const dashboard = JSON.parse(
          JSON.stringify(template).replace(/\${project_name}/g, config.projectName).replace(/\${project_id}/g, config.projectId)
        )
        const res = await fetch(`${grafanaUrl}/api/dashboards/db`, {
          method:  'POST',
          headers: { Authorization: `Bearer ${grafanaKey}`, 'Content-Type': 'application/json' },
          body:    JSON.stringify({ dashboard, overwrite: true }),
        })
        const body = res.ok ? await res.json() as { url?: string } : {}
        outputs.grafanaDashboardUrl = body.url ? `${grafanaUrl}${body.url}` : ''
      }
    }

    if (provider === 'datadog' || provider === 'both') {
      const ddApi = process.env.DATADOG_API_KEY
      const ddApp = process.env.DATADOG_APP_KEY
      const ddSite = process.env.DATADOG_SITE ?? 'datadoghq.com'
      if (ddApi && ddApp) {
        const ddTemplate = await import('@/lib/monitoring-templates/datadog.json')
        const dashboard = JSON.parse(
          JSON.stringify(ddTemplate).replace(/\${project_name}/g, config.projectName).replace(/\${project_id}/g, config.projectId)
        )
        const res = await fetch(`https://api.${ddSite}/api/v1/dashboard`, {
          method:  'POST',
          headers: { 'DD-API-KEY': ddApi, 'DD-APPLICATION-KEY': ddApp, 'Content-Type': 'application/json' },
          body:    JSON.stringify(dashboard),
        })
        const body = res.ok ? await res.json() as { id?: string } : {}
        outputs.datadogDashboardId = body.id ?? ''
      }
    }

    return { success: true, outputs }
  }

  async teardown(config: CloudAdapterConfig): Promise<void> {
    const tfDir = path.join(process.cwd(), 'terraform/modules/gcp')
    const vars = [
      `-var="project_name=${config.projectName}"`,
      `-var="project_id=${config.projectId}"`,
      `-var="region=${config.region}"`,
    ].join(' ')

    if (process.env.TERRAFORM_DRY_RUN !== 'true') {
      execSync(`terraform -chdir=${tfDir} destroy ${vars} -auto-approve`, { stdio: 'pipe' })
    }
  }
}
