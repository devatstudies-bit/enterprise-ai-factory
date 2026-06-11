import { execSync } from 'child_process'
import path from 'path'
import type { CloudAdapter, CloudAdapterConfig, AdapterResult } from '@/types'

export class AWSAdapter implements CloudAdapter {

  async provisionInfrastructure(config: CloudAdapterConfig): Promise<AdapterResult> {
    const tfDir = path.join(process.cwd(), 'terraform/modules/aws')
    const vars = [
      `-var="project_name=${config.projectName}"`,
      `-var="project_id=${config.projectId}"`,
      `-var="region=${config.region}"`,
      `-var="risk_tier=${config.riskTier}"`,
    ].join(' ')

    if (process.env.TERRAFORM_DRY_RUN === 'true') {
      execSync(`terraform -chdir=${tfDir} init -input=false`, { stdio: 'pipe' })
      execSync(`terraform -chdir=${tfDir} plan ${vars} -out=tfplan`, { stdio: 'pipe' })
      return {
        success: true,
        outputs: { dryRun: 'true', planFile: `${tfDir}/tfplan` },
      }
    }

    execSync(`terraform -chdir=${tfDir} init -input=false`, { stdio: 'pipe' })
    execSync(`terraform -chdir=${tfDir} apply ${vars} -auto-approve`, { stdio: 'pipe' })

    const outputRaw = execSync(`terraform -chdir=${tfDir} output -json`, { stdio: 'pipe' }).toString()
    const tf = JSON.parse(outputRaw) as Record<string, { value: string }>

    return {
      success: true,
      outputs: {
        s3BucketName:      tf.s3_bucket_name?.value ?? '',
        sagemakerDomainId: tf.sagemaker_domain_id?.value ?? '',
        iamRoleArn:        tf.sagemaker_role_arn?.value ?? '',
        vpcId:             tf.vpc_id?.value ?? '',
      },
    }
  }

  async createRepository(config: CloudAdapterConfig): Promise<AdapterResult> {
    const org   = process.env.GITHUB_ORG
    const token = process.env.GITHUB_TOKEN
    const template = process.env.GITHUB_TEMPLATE_REPO

    if (!org || !token) {
      return { success: false, outputs: {}, errorMessage: 'GITHUB_ORG or GITHUB_TOKEN not set' }
    }

    const body: Record<string, unknown> = {
      name:    config.projectName,
      private: true,
      description: `AI Factory — ${config.projectName}`,
    }

    const endpoint = template
      ? `https://api.github.com/repos/${org}/${template}/generate`
      : `https://api.github.com/orgs/${org}/repos`

    const res = await fetch(endpoint, {
      method:  'POST',
      headers: { Authorization: `token ${token}`, 'Content-Type': 'application/json', Accept: 'application/vnd.github+json' },
      body:    JSON.stringify(body),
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
    // Calls GitHub Actions API to trigger the CI/CD workflow in the created repo
    const org   = process.env.GITHUB_ORG
    const token = process.env.GITHUB_TOKEN
    if (!org || !token) {
      return { success: false, outputs: {}, errorMessage: 'GITHUB_ORG or GITHUB_TOKEN not set' }
    }

    const workflowUrl = `https://api.github.com/repos/${org}/${config.projectName}/actions/workflows/cicd.yml/dispatches`
    const res = await fetch(workflowUrl, {
      method:  'POST',
      headers: { Authorization: `token ${token}`, 'Content-Type': 'application/json', Accept: 'application/vnd.github+json' },
      body:    JSON.stringify({ ref: 'main', inputs: { environment: 'staging' } }),
    })

    return {
      success: res.ok || res.status === 404, // 404 means workflow doesn't exist yet (ok for initial setup)
      outputs: {
        pipelineUrl:         `https://github.com/${org}/${config.projectName}/actions`,
        stagingEnvironment:  `${config.projectName}-staging`,
        productionEnvironment: `${config.projectName}-production`,
      },
    }
  }

  async wireMonitoring(config: CloudAdapterConfig, provider: 'grafana' | 'datadog' | 'both'): Promise<AdapterResult> {
    const outputs: Record<string, string> = {}
    const template = await import('@/lib/monitoring-templates/grafana.json')

    if (provider === 'grafana' || provider === 'both') {
      const grafanaUrl = process.env.GRAFANA_URL
      const grafanaKey = process.env.GRAFANA_API_KEY
      if (grafanaUrl && grafanaKey) {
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
        outputs.grafanaDashboardUid = config.projectId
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
        const body = res.ok ? await res.json() as { id?: string; url?: string } : {}
        outputs.datadogDashboardUrl = body.url ?? ''
        outputs.datadogDashboardId  = body.id ?? ''
      }
    }

    return { success: true, outputs }
  }

  async teardown(config: CloudAdapterConfig): Promise<void> {
    const tfDir = path.join(process.cwd(), 'terraform/modules/aws')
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
