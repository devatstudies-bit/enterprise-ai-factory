# Root Terraform module — calls cloud-specific child modules.
# Invoked from the adapter layer with per-project variables.

terraform {
  required_version = ">= 1.5"
  required_providers {
    aws     = { source = "hashicorp/aws",    version = "~> 5.0" }
    azurerm = { source = "hashicorp/azurerm", version = "~> 3.0" }
    google  = { source = "hashicorp/google",  version = "~> 5.0" }
    random  = { source = "hashicorp/random",  version = "~> 3.0" }
  }
}

variable "project_name" { type = string }
variable "project_id"   { type = string }
variable "cloud_stack"  { type = list(string); default = ["AWS"] }
variable "risk_tier"    { type = string;       default = "Tier3-Medium" }

module "aws" {
  count        = contains(var.cloud_stack, "AWS") ? 1 : 0
  source       = "./modules/aws"
  project_name = var.project_name
  project_id   = var.project_id
  risk_tier    = var.risk_tier
}

module "azure" {
  count        = contains(var.cloud_stack, "Azure") ? 1 : 0
  source       = "./modules/azure"
  project_name = var.project_name
  project_id   = var.project_id
  risk_tier    = var.risk_tier
}

module "gcp" {
  count        = contains(var.cloud_stack, "GCP") ? 1 : 0
  source       = "./modules/gcp"
  project_name = var.project_name
  project_id   = var.project_id
  gcp_project  = var.project_id
  risk_tier    = var.risk_tier
}
