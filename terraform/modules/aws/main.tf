variable "project_name" { type = string }
variable "project_id"   { type = string }
variable "region"       { type = string; default = "us-east-1" }
variable "risk_tier"    { type = string; default = "Tier3-Medium" }

provider "aws" { region = var.region }

resource "random_id" "suffix" { byte_length = 4 }

# ─── Networking ───────────────────────────────────────────────────────────────

resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true
  tags = { Name = "ai-factory-${var.project_name}", Project = var.project_name, RiskTier = var.risk_tier }
}

resource "aws_subnet" "main" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.1.0/24"
  availability_zone = "${var.region}a"
  tags = { Name = "ai-factory-${var.project_name}-subnet" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "ai-factory-${var.project_name}-igw" }
}

# ─── Storage ──────────────────────────────────────────────────────────────────

resource "aws_s3_bucket" "ai_factory" {
  bucket = "ai-factory-${var.project_name}-${random_id.suffix.hex}"
  tags   = { Project = var.project_name, RiskTier = var.risk_tier }
}

resource "aws_s3_bucket_versioning" "main" {
  bucket = aws_s3_bucket.ai_factory.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "main" {
  bucket = aws_s3_bucket.ai_factory.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# ─── IAM ──────────────────────────────────────────────────────────────────────

resource "aws_iam_role" "sagemaker" {
  name = "ai-factory-sagemaker-${var.project_name}"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "sagemaker.amazonaws.com" }
    }]
  })
  tags = { Project = var.project_name }
}

resource "aws_iam_role_policy_attachment" "sagemaker_full" {
  role       = aws_iam_role.sagemaker.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSageMakerFullAccess"
}

resource "aws_iam_role_policy_attachment" "s3_full" {
  role       = aws_iam_role.sagemaker.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonS3FullAccess"
}

# ─── ECR ──────────────────────────────────────────────────────────────────────

resource "aws_ecr_repository" "main" {
  name                 = "ai-factory-${var.project_name}"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration { scan_on_push = true }

  tags = { Project = var.project_name }
}

# ─── SageMaker domain ─────────────────────────────────────────────────────────

resource "aws_sagemaker_domain" "main" {
  domain_name = "ai-factory-${var.project_name}"
  auth_mode   = "IAM"
  vpc_id      = aws_vpc.main.id
  subnet_ids  = [aws_subnet.main.id]

  default_user_settings {
    execution_role = aws_iam_role.sagemaker.arn
  }

  tags = { Project = var.project_name, RiskTier = var.risk_tier }
}

# ─── Outputs ──────────────────────────────────────────────────────────────────

output "s3_bucket_name"      { value = aws_s3_bucket.ai_factory.bucket }
output "sagemaker_domain_id" { value = aws_sagemaker_domain.main.id }
output "sagemaker_role_arn"  { value = aws_iam_role.sagemaker.arn }
output "ecr_repo_uri"        { value = aws_ecr_repository.main.repository_url }
output "vpc_id"              { value = aws_vpc.main.id }
