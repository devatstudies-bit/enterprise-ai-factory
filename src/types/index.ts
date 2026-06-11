// ─── Cloud ────────────────────────────────────────────────────────────────────

export type CloudProvider = 'AWS' | 'Azure' | 'GCP'

export interface CloudAdapterConfig {
  provider: CloudProvider
  region: string
  projectId: string
  projectName: string
  riskTier: string
  aiPattern: string
}

export interface AdapterResult {
  success: boolean
  outputs: Record<string, string>
  errorMessage?: string
}

export interface CloudAdapter {
  provisionInfrastructure(config: CloudAdapterConfig): Promise<AdapterResult>
  createRepository(config: CloudAdapterConfig): Promise<AdapterResult>
  setupCICD(config: CloudAdapterConfig): Promise<AdapterResult>
  wireMonitoring(config: CloudAdapterConfig, provider: 'grafana' | 'datadog' | 'both'): Promise<AdapterResult>
  teardown(config: CloudAdapterConfig): Promise<void>
}

// ─── Pipeline steps ───────────────────────────────────────────────────────────

export interface PipelineStepDefinition {
  number: number
  name: string
  description: string
  adapterMethod?: keyof CloudAdapter
  isHumanGate?: boolean
}

export const PIPELINE_STEPS: PipelineStepDefinition[] = [
  { number: 6,  name: 'Pattern selection',          description: 'Rules engine selects AI pattern from catalog' },
  { number: 7,  name: 'Infrastructure provisioning', description: 'Terraform provisions VPC, IAM, storage, compute', adapterMethod: 'provisionInfrastructure' },
  { number: 8,  name: 'Build / buy check',           description: 'Policy engine validates vendor against approved list' },
  { number: 9,  name: 'Dev environment',             description: 'GitHub repo + ML workspace created', adapterMethod: 'createRepository' },
  { number: 10, name: 'Eval harness',                description: 'Golden datasets loaded, metric thresholds configured' },
  { number: 11, name: 'Governance gate',             description: 'AI registry entry, risk evidence, approval workflow', isHumanGate: true },
  { number: 12, name: 'CI/CD pipeline',              description: 'Build → test → staging → production gates wired', adapterMethod: 'setupCICD' },
  { number: 13, name: 'Adoption kit',                description: 'Runbook, training deck, feedback form generated' },
  { number: 14, name: 'Monitoring',                  description: 'Grafana + Datadog dashboards and alerts provisioned', adapterMethod: 'wireMonitoring' },
]

// ─── Step form field schemas ──────────────────────────────────────────────────

export type ProjectDomainLabel = 'Healthcare' | 'Finance' | 'Operations' | 'HR' | 'Marketing' | 'Customer Service' | 'Supply Chain' | 'Other'
export type PriorityLabel = 'Critical' | 'High' | 'Medium' | 'Low'

export interface IntakeFormData {
  projectName: string
  domain: ProjectDomainLabel
  priority: PriorityLabel
  businessOwner: string
  technicalOwner: string
  problemStatement: string
  expectedOutcome: string
  stakeholders: string[]
  estimatedTimeline: '1-3 months' | '3-6 months' | '6-12 months' | '12+ months'
  estimatedBudgetUSD?: number
}

export interface ValueHypothesisFormData {
  primaryValueDriver: 'Cost Reduction' | 'Revenue Growth' | 'Risk Reduction' | 'Efficiency Gain' | 'Customer Experience' | 'Compliance'
  baselineMetricName: string
  baselineValue: number
  baselineUnit: string
  targetValue: number
  expectedROIPercent: number
  timeToValueMonths: 3 | 6 | 12 | 18 | 24
  successCriteria: string
  measurementApproach: string
  kvpStatements: string[]
}

export interface FeasibilityFormData {
  technicalComplexity: 'Low' | 'Medium' | 'High' | 'Very High'
  dataAvailability: 'Available Now' | 'Partially Available' | 'Needs Collection' | 'Unknown'
  teamCapability: 'Fully Capable' | 'Needs Training' | 'Needs Hire' | 'Needs Partner'
  buildVsBuy: 'Build' | 'Buy' | 'Hybrid'
  vendorCandidates: string[]
  existingIntegrations: string[]
  engineeringEstimatePersonMonths: number
  technicalDependencies: string
  technicalRisks: string
  pilotApproach: string
  feasibilityScore: number // 1–10
}

export type BiasRiskArea = 'Race' | 'Gender' | 'Age' | 'Disability' | 'Geography' | 'Socioeconomic' | 'None'
export type RegulatoryFramework = 'GDPR' | 'CCPA' | 'HIPAA' | 'SOX' | 'PCI-DSS' | 'EU AI Act' | 'None'

export interface RiskClassificationFormData {
  riskTier: 'Tier1-Critical' | 'Tier2-High' | 'Tier3-Medium' | 'Tier4-Low'
  impactedPopulation: '<100' | '100-1000' | '1000-10000' | '>10000'
  decisionReversibility: 'Fully Reversible' | 'Partially Reversible' | 'Irreversible'
  humanOversightLevel: 'Full Human Control' | 'Human in Loop' | 'Human on Loop' | 'Fully Automated'
  biasRiskAreas: BiasRiskArea[]
  regulatoryFrameworks: RegulatoryFramework[]
  explainabilityRequired: boolean
  adversarialRiskAssessed: boolean
  riskMitigationPlan: string
  residualRiskAcceptance: 'Acceptable' | 'Requires Monitoring' | 'Unacceptable'
  approvalRequiredFrom: string[]
}

export interface DataSource {
  name: string
  type: 'Database' | 'Data Warehouse' | 'API' | 'Files' | 'Streaming' | 'Third Party'
  owner: string
  location: string
  volumeGB?: number
}

export type PiiType = 'Name' | 'Email' | 'SSN' | 'Financial' | 'Health' | 'Location' | 'Biometric'

export interface DataReadinessFormData {
  dataSources: DataSource[]
  estimatedTotalVolumeGB: number
  dataQualityScore: number // 1–10
  piiPresent: boolean
  piiTypes: PiiType[]
  legalBasisForProcessing: 'Consent' | 'Contract' | 'Legal Obligation' | 'Legitimate Interest' | 'Vital Interest' | 'Public Task'
  dataRetentionMonths: number
  dataLineageDocumented: boolean
  labelingRequired: boolean
  labelingApproach?: 'Internal Team' | 'Crowdsourcing' | 'Expert Annotation' | 'Semi-supervised' | 'Not Required'
  syntheticDataAllowed: boolean
  dataGovernanceApprovalObtained: boolean
  featureEngineeringNotes: string
}

export type StepFormData =
  | IntakeFormData
  | ValueHypothesisFormData
  | FeasibilityFormData
  | RiskClassificationFormData
  | DataReadinessFormData

// ─── UI types ─────────────────────────────────────────────────────────────────

export type PipelineStepStatus = 'WAITING' | 'RUNNING' | 'DONE' | 'FAILED' | 'NEEDS_REVIEW' | 'SKIPPED'
export type ProjectStatus = 'INTAKE' | 'IN_REVIEW' | 'APPROVED' | 'PIPELINE_RUNNING' | 'IN_PRODUCTION' | 'RETIRED'
export type StepStatus = 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED'

export interface ProjectSummary {
  id: string
  name: string
  domain: string
  priority: string
  businessOwner: string
  cloudStack: string[]
  status: ProjectStatus
  stepsApproved: number
  createdAt: string
  updatedAt: string
}

export interface BullJobPayload {
  runId: string
  projectId: string
  projectName: string
  cloudStack: CloudProvider[]
  riskTier: string
  aiPattern: string
  monitoringStack: 'grafana' | 'datadog' | 'both'
  region: string
}
