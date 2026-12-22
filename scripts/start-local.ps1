param(
    [int]$BackendPort = 8080,
    [int]$FrontendPort = 5173
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot

if (-not $env:DB_URL -or -not $env:DB_USERNAME -or -not $env:DB_PASSWORD) {
    throw 'Set DB_URL, DB_USERNAME and DB_PASSWORD before starting the backend.'
}
if (-not $env:JWT_SECRET -or $env:JWT_SECRET.Length -lt 32) {
    throw 'Set JWT_SECRET with at least 32 characters before starting the backend.'
}

$backend = Start-Process -FilePath (Join-Path $repo 'backend\mvnw.cmd') -WorkingDirectory (Join-Path $repo 'backend') -ArgumentList @('spring-boot:run', "-Dspring-boot.run.arguments=--server.port=$BackendPort") -PassThru
$frontend = Start-Process -FilePath 'npm.cmd' -WorkingDirectory (Join-Path $repo 'frontend') -ArgumentList @('run', 'dev', '--', '--host', '127.0.0.1', '--port', $FrontendPort) -PassThru

Write-Host "Backend PID $($backend.Id): http://127.0.0.1:$BackendPort"
Write-Host "Frontend PID $($frontend.Id): http://127.0.0.1:$FrontendPort"
Write-Host 'Stop the two processes when the demo is finished.'
