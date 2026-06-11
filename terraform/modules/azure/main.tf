variable "project_name"     { type = string }
variable "project_id"       { type = string }
variable "location"         { type = string; default = "eastus" }
variable "risk_tier"        { type = string; default = "Tier3-Medium" }
variable "subscription_id"  { type = string; default = "" }

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id != "" ? var.subscription_id : null
}

resource "random_id" "suffix" { byte_length = 4 }

resource "azurerm_resource_group" "main" {
  name     = "ai-factory-${var.project_name}-rg"
  location = var.location
  tags     = { Project = var.project_name, RiskTier = var.risk_tier }
}

resource "azurerm_storage_account" "main" {
  name                     = "aifactory${random_id.suffix.hex}"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = azurerm_resource_group.main.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  tags                     = { Project = var.project_name }
}

resource "azurerm_container_registry" "main" {
  name                = "aifactory${random_id.suffix.hex}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "Basic"
  admin_enabled       = false
  tags                = { Project = var.project_name }
}

resource "azurerm_machine_learning_workspace" "main" {
  name                    = "ai-factory-${var.project_name}"
  location                = azurerm_resource_group.main.location
  resource_group_name     = azurerm_resource_group.main.name
  application_insights_id = azurerm_application_insights.main.id
  key_vault_id            = azurerm_key_vault.main.id
  storage_account_id      = azurerm_storage_account.main.id
  container_registry_id   = azurerm_container_registry.main.id
  identity { type = "SystemAssigned" }
  tags = { Project = var.project_name, RiskTier = var.risk_tier }
}

resource "azurerm_application_insights" "main" {
  name                = "ai-factory-${var.project_name}-appins"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  application_type    = "web"
}

data "azurerm_client_config" "current" {}

resource "azurerm_key_vault" "main" {
  name                = "aifactorykv${random_id.suffix.hex}"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  tenant_id           = data.azurerm_client_config.current.tenant_id
  sku_name            = "standard"
}

output "resource_group_name"    { value = azurerm_resource_group.main.name }
output "ml_workspace_name"      { value = azurerm_machine_learning_workspace.main.name }
output "storage_account_name"   { value = azurerm_storage_account.main.name }
output "container_registry_url" { value = azurerm_container_registry.main.login_server }
