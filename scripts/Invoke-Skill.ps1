<#
.SYNOPSIS
PowerShell runner for standalone skill repository dvo-kubernetes-deployment-manifests.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/dvo-kubernetes-deployment-manifests'
)

$ErrorActionPreference = 'Stop'
$SkillId = '128'
$SkillSlug = 'dvo-kubernetes-deployment-manifests'
$RepoUrl = 'https://github.com/vbc-official/dvo-kubernetes-deployment-manifests.git'

$RequiredInputs = @(
    @{ Field = 'Workload Profile'; Detail = 'Observed steady-state and peak CPU/memory usage, startup duration, and replica count.' },
    @{ Field = 'Health Endpoints'; Detail = 'HTTP/gRPC/TCP paths for /healthz (liveness) and /readyz (readiness).' },
    @{ Field = 'Scaling & Availability SLA'; Detail = 'Minimum replicas, HPA metrics, and acceptable disruption budget.' },
    @{ Field = 'Security Constraints'; Detail = 'Non-root UID, dropped capabilities, and readOnlyRootFilesystem requirements.' }
)
$Checklist = @(
    'Hardened Deployment/StatefulSet manifest with securityContext and resource bounds',
    'Calibrated startup, readiness, and liveness probe definitions',
    'PodDisruptionBudget and topologySpreadConstraints manifests',
    'Server-side dry-run and policy validation output'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Kubernetes Deployments, Resource Limits, Probes, and PDBs'
            Category = 'Cloud, DevOps & Platform'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
