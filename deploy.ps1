param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,

    [string]$Region = "us-central1",

    [string]$ServiceName = "unicorn-birthday-app"
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
    Write-Error "Google Cloud CLI (gcloud) is not installed or not on PATH. Install via: winget install --id Google.CloudSDK"
}

Write-Host "Setting active GCP project to $ProjectId..."
gcloud config set project $ProjectId

Write-Host "Enabling Cloud Run, Cloud Build, and Artifact Registry APIs..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

Write-Host "Deploying $ServiceName to Cloud Run ($Region)..."
gcloud run deploy $ServiceName `
    --source . `
    --region $Region `
    --allow-unauthenticated `
    --port 8080

Write-Host "Deployment complete! Share the Service URL printed above with your friends."
