import type { CloudAdapter, CloudAdapterConfig, AdapterResult } from '@/types'

export class MockAdapter implements CloudAdapter {
  private async simulate(ms = 800): Promise<void> {
    await new Promise(r => setTimeout(r, ms))
  }

  async provisionInfrastructure(config: CloudAdapterConfig): Promise<AdapterResult> {
    await this.simulate(1200)
    return {
      success: true,
      outputs: {
        vpcId: `vpc-mock-${config.projectId.slice(0, 8)}`,
        s3BucketName: `ai-factory-${config.provider.toLowerCase()}-${config.projectId.slice(0, 8)}`,
        sagemakerDomainArn: `arn:mock:sagemaker:${config.region}:123456789:domain/ai-factory-${config.projectId.slice(0, 8)}`,
        iamRoleArn: `arn:mock:iam::123456789:role/ai-factory-${config.projectId.slice(0, 8)}`,
        ecrRepoUri: `123456789.dkr.ecr.${config.region}.amazonaws.com/ai-factory-${config.projectId.slice(0, 8)}`,
        terraformStateKey: `ai-factory/${config.projectId}/terraform.tfstate`,
      },
    }
  }

  async createRepository(config: CloudAdapterConfig): Promise<AdapterResult> {
    await this.simulate(600)
    return {
      success: true,
      outputs: {
        repoUrl: `https://github.com/mock-org/${config.projectName}`,
        defaultBranch: 'main',
        workspaceUrl: `https://mock-workspace.${config.provider.toLowerCase()}.com/${config.projectName}`,
      },
    }
  }

  async setupCICD(config: CloudAdapterConfig): Promise<AdapterResult> {
    await this.simulate(700)
    return {
      success: true,
      outputs: {
        pipelineArn: `arn:mock:codepipeline:${config.region}:123456789:${config.projectName}`,
        pipelineUrl: `https://console.mock.${config.provider.toLowerCase()}.com/pipeline/${config.projectName}`,
        stagingEnvironment: `${config.projectName}-staging`,
        productionEnvironment: `${config.projectName}-production`,
      },
    }
  }

  async wireMonitoring(config: CloudAdapterConfig, provider: 'grafana' | 'datadog' | 'both'): Promise<AdapterResult> {
    await this.simulate(500)
    const outputs: Record<string, string> = {}
    if (provider === 'grafana' || provider === 'both') {
      outputs.grafanaDashboardUrl = `https://mock-grafana.yourorg.com/d/ai-factory-${config.projectId.slice(0, 8)}`
      outputs.grafanaDashboardUid = `ai-factory-${config.projectId.slice(0, 8)}`
    }
    if (provider === 'datadog' || provider === 'both') {
      outputs.datadogDashboardUrl = `https://app.datadoghq.com/dashboard/mock-${config.projectId.slice(0, 8)}`
      outputs.datadogMonitorId = `mock-monitor-${config.projectId.slice(0, 8)}`
    }
    return { success: true, outputs }
  }

  async teardown(_config: CloudAdapterConfig): Promise<void> {
    await this.simulate(300)
  }
}
