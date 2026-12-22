[CmdletBinding()]
param(
    [string]$ApiBaseUrl,
    [string]$MaterialFile
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($ApiBaseUrl)) {
    $ApiBaseUrl = if ($env:HKDN_API_URL) { $env:HKDN_API_URL } else { 'http://127.0.0.1:8080/api' }
}
$ApiBaseUrl = $ApiBaseUrl.TrimEnd('/')

if ([string]::IsNullOrWhiteSpace($MaterialFile)) {
    $MaterialFile = if ($env:DEMO_MATERIAL_FILE) {
        $env:DEMO_MATERIAL_FILE
    } else {
        Join-Path (Split-Path -Parent $PSScriptRoot) 'docs\demo-material.pdf'
    }
}

function Require-Environment([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "Missing required environment variable: $Name"
    }
    return $value
}

$adminEmail = Require-Environment 'DEMO_ADMIN_EMAIL'
$adminPassword = Require-Environment 'DEMO_ADMIN_PASSWORD'
$issuerEmail = Require-Environment 'DEMO_ISSUER_EMAIL'
$issuerPassword = Require-Environment 'DEMO_ISSUER_PASSWORD'
$studentEmail = Require-Environment 'DEMO_STUDENT_EMAIL'
$studentPassword = Require-Environment 'DEMO_STUDENT_PASSWORD'

$adminName = if ($env:DEMO_ADMIN_NAME) { $env:DEMO_ADMIN_NAME } else { 'HKDN Demo Admin' }
$issuerName = if ($env:DEMO_ISSUER_NAME) { $env:DEMO_ISSUER_NAME } else { 'HKDN Demo Issuer' }
$studentName = if ($env:DEMO_STUDENT_NAME) { $env:DEMO_STUDENT_NAME } else { 'HKDN Demo Student' }
$certificateCode = if ($env:DEMO_CERTIFICATE_CODE) { $env:DEMO_CERTIFICATE_CODE } else { 'CERT-DEMO-LOCAL' }
$certificateTitle = if ($env:DEMO_CERTIFICATE_TITLE) { $env:DEMO_CERTIFICATE_TITLE } else { 'HKDN Demo Certificate' }
$materialTitle = if ($env:DEMO_MATERIAL_TITLE) { $env:DEMO_MATERIAL_TITLE } else { 'HKDN Demo Material' }

function Invoke-Api {
    param(
        [ValidateSet('GET', 'POST', 'PATCH', 'PUT', 'DELETE')]
        [string]$Method,
        [string]$Path,
        [string]$Token,
        [object]$Body
    )

    $headers = @{}
    if (-not [string]::IsNullOrWhiteSpace($Token)) {
        $headers.Authorization = "Bearer $Token"
    }

    $parameters = @{
        Method      = $Method
        Uri         = "$ApiBaseUrl$Path"
        Headers     = $headers
        ErrorAction = 'Stop'
    }
    if ($null -ne $Body) {
        $parameters.Body = $Body | ConvertTo-Json -Depth 8
        $parameters.ContentType = 'application/json'
    }
    return Invoke-RestMethod @parameters
}

function Login([string]$Email, [string]$Password) {
    $response = Invoke-Api -Method POST -Path '/auth/login' -Body @{
        email = $Email
        password = $Password
    }
    if ([string]::IsNullOrWhiteSpace($response.accessToken)) {
        throw "Login did not return an access token for $Email"
    }
    return $response.accessToken
}

function Ensure-Student {
    try {
        return Login $studentEmail $studentPassword
    } catch {
        Write-Host "[seed] Registering student $studentEmail"
        try {
            Invoke-Api -Method POST -Path '/auth/register' -Body @{
                fullName = $studentName
                email = $studentEmail
                password = $studentPassword
            } | Out-Null
        } catch {
            # A concurrent/idempotent run may have created it between login and register.
            Write-Verbose "Student registration response: $($_.Exception.Message)"
        }
        return Login $studentEmail $studentPassword
    }
}

function Ensure-Issuer([string]$AdminToken) {
    $query = [Uri]::EscapeDataString($issuerEmail)
    $page = Invoke-Api -Method GET -Path "/admin/users?q=$query&size=100" -Token $AdminToken
    $existing = @($page.content) | Where-Object { $_.email -ieq $issuerEmail } | Select-Object -First 1
    if ($null -eq $existing) {
        Write-Host "[seed] Creating issuer $issuerEmail"
        try {
            Invoke-Api -Method POST -Path '/admin/users' -Token $AdminToken -Body @{
                fullName = $issuerName
                email = $issuerEmail
                password = $issuerPassword
                roles = @('ISSUER')
            } | Out-Null
        } catch {
            Write-Verbose "Issuer creation response: $($_.Exception.Message)"
        }
    }
    return Login $issuerEmail $issuerPassword
}

function Ensure-Certificate([string]$IssuerToken) {
    $query = [Uri]::EscapeDataString($certificateCode)
    $page = Invoke-Api -Method GET -Path "/certificates?q=$query&size=100" -Token $IssuerToken
    $certificate = @($page.content) | Where-Object { $_.code -ieq $certificateCode } | Select-Object -First 1
    if ($null -eq $certificate) {
        Write-Host "[seed] Creating certificate $certificateCode"
        $certificate = Invoke-Api -Method POST -Path '/certificates' -Token $IssuerToken -Body @{
            code = $certificateCode
            title = $certificateTitle
            description = 'Created by scripts/seed-demo.ps1'
            recipientName = $studentName
            recipientEmail = $studentEmail
            issuerName = $issuerName
            expiresAt = [DateTimeOffset]::UtcNow.AddYears(1).ToString('o')
        }
    }

    if ($certificate.status -eq 'DRAFT') {
        Write-Host "[seed] Issuing certificate $certificateCode"
        $certificate = Invoke-Api -Method POST -Path "/certificates/$($certificate.id)/issue" -Token $IssuerToken
    } elseif ($certificate.status -eq 'PENDING_BLOCKCHAIN') {
        Write-Host "[seed] Retrying Blockchain for certificate $certificateCode"
        $certificate = Invoke-Api -Method POST -Path "/certificates/$($certificate.id)/retry-blockchain" -Token $IssuerToken
    }

    Write-Host "[seed] Certificate $($certificate.code): status=$($certificate.status), blockchain=$($certificate.blockchainStatus)"
    return $certificate
}

function Invoke-MultipartUpload([string]$Token, [string]$FilePath) {
    if (-not (Test-Path -LiteralPath $FilePath -PathType Leaf)) {
        throw "Material PDF not found: $FilePath"
    }
    $resolved = (Resolve-Path -LiteralPath $FilePath).Path
    $client = [System.Net.Http.HttpClient]::new()
    try {
        $request = [System.Net.Http.HttpRequestMessage]::new(
            [System.Net.Http.HttpMethod]::Post,
            "$ApiBaseUrl/materials/upload")
        $request.Headers.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer', $Token)
        $content = [System.Net.Http.MultipartFormDataContent]::new()
        $fields = @{
            title = $materialTitle
            author = $issuerName
            description = 'PDF created by scripts/seed-demo.ps1'
            subject = 'HKDN Demo'
        }
        foreach ($field in $fields.GetEnumerator()) {
            $content.Add([System.Net.Http.StringContent]::new([string]$field.Value), $field.Key)
        }
        $fileBytes = [IO.File]::ReadAllBytes($resolved)
        $fileContent = [System.Net.Http.ByteArrayContent]::new($fileBytes)
        $fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse('application/pdf')
        $content.Add($fileContent, 'file', [IO.Path]::GetFileName($resolved))
        $request.Content = $content
        $response = $client.SendAsync($request).GetAwaiter().GetResult()
        $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if (-not $response.IsSuccessStatusCode) {
            throw "Material upload failed ($([int]$response.StatusCode)): $body"
        }
        return $body | ConvertFrom-Json
    } finally {
        $client.Dispose()
    }
}

function Ensure-Material([string]$IssuerToken, [string]$AdminToken) {
    $query = [Uri]::EscapeDataString($materialTitle)
    $page = Invoke-Api -Method GET -Path "/materials/my?q=$query&size=100" -Token $IssuerToken
    $material = @($page.content) | Where-Object { $_.title -ieq $materialTitle } | Select-Object -First 1
    if ($null -eq $material) {
        Write-Host "[seed] Uploading material $materialTitle"
        $material = Invoke-MultipartUpload -Token $IssuerToken -FilePath $MaterialFile
    }

    if ($material.reviewStatus -eq 'REJECTED') {
        Write-Host "[seed] Resubmitting rejected material $($material.id)"
        $material = Invoke-Api -Method POST -Path "/materials/$($material.id)/resubmit" -Token $IssuerToken
    }
    if ($material.reviewStatus -eq 'PENDING') {
        Write-Host "[seed] Approving material $($material.id)"
        $material = Invoke-Api -Method POST -Path "/materials/$($material.id)/approve" -Token $AdminToken
    }

    $blockchain = if ($material.latestVersion) { $material.latestVersion.blockchainStatus } else { $null }
    Write-Host "[seed] Material $($material.title): review=$($material.reviewStatus), blockchain=$blockchain"
    return $material
}

Write-Host "[seed] API: $ApiBaseUrl"
$adminToken = Login $adminEmail $adminPassword
$issuerToken = Ensure-Issuer $adminToken
$studentToken = Ensure-Student
$certificate = Ensure-Certificate $issuerToken
$material = Ensure-Material $issuerToken $adminToken

Write-Host '[seed] Completed without deleting or resetting any data.'
Write-Host "[seed] Demo certificate id=$($certificate.id), code=$($certificate.code)"
Write-Host "[seed] Demo material id=$($material.id), title=$($material.title)"
