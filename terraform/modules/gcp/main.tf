variable "project_name" { type = string }
variable "project_id"   { type = string }
variable "region"       { type = string; default = "us-central1" }
variable "risk_tier"    { type = string; default = "Tier3-Medium" }
variable "gcp_project"  { type = string }

provider "google" {
  project = var.gcp_project
  region  = var.region
}

resource "random_id" "suffix" { byte_length = 4 }

resource "google_project_service" "aiplatform" {
  service            = "aiplatform.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "bigquery" {
  service            = "bigquery.googleapis.com"
  disable_on_destroy = false
}

resource "google_storage_bucket" "ai_factory" {
  name          = "ai-factory-${var.project_name}-${random_id.suffix.hex}"
  location      = var.region
  force_destroy = false

  versioning { enabled = true }

  labels = { project = replace(lower(var.project_name), "_", "-"), risk_tier = lower(replace(var.risk_tier, "-", "_")) }
}

resource "google_artifact_registry_repository" "main" {
  location      = var.region
  repository_id = "ai-factory-${replace(lower(var.project_name), "_", "-")}"
  description   = "AI Factory Docker images for ${var.project_name}"
  format        = "DOCKER"

  labels = { project = replace(lower(var.project_name), "_", "-") }
}

resource "google_service_account" "ai_factory" {
  account_id   = "ai-factory-${random_id.suffix.hex}"
  display_name = "AI Factory — ${var.project_name}"
}

resource "google_project_iam_member" "vertex_user" {
  project = var.gcp_project
  role    = "roles/aiplatform.user"
  member  = "serviceAccount:${google_service_account.ai_factory.email}"
}

resource "google_project_iam_member" "storage_admin" {
  project = var.gcp_project
  role    = "roles/storage.objectAdmin"
  member  = "serviceAccount:${google_service_account.ai_factory.email}"
}

output "vertex_ai_endpoint"    { value = "https://${var.region}-aiplatform.googleapis.com" }
output "gcs_bucket_name"       { value = google_storage_bucket.ai_factory.name }
output "artifact_registry_url" { value = "${var.region}-docker.pkg.dev/${var.gcp_project}/${google_artifact_registry_repository.main.repository_id}" }
output "service_account_email" { value = google_service_account.ai_factory.email }
