#!/usr/bin/env pwsh
<#
.SYNOPSIS
  在 GitHub 仓库 gmfrank777-lgtm/icalendar 中初始化与 OpenIDEA 一致的 Issue/PR 标签状态机。
.USAGE
  pwsh -File scripts/init-github-labels.ps1
#>
param(
    [string]$Repo = "gmfrank777-lgtm/icalendar"
)

$ErrorActionPreference = "Stop"

$candidates = @(
    @(
        $env:OPENIDEA_GH
        "C:\Program Files\GitHub CLI\gh.exe"
    ) | Where-Object { $_ -and (Test-Path $_) }
)

if ($candidates.Count -gt 0) {
    $gh = $candidates[0]
} else {
    $ghCmd = Get-Command gh -ErrorAction SilentlyContinue
    if ($ghCmd) {
        $gh = $ghCmd.Source
    } else {
        $openideaGh = Join-Path $env:LOCALAPPDATA "ai.l0ng.openidea\tools\gh\bin\gh.exe"
        if (Test-Path $openideaGh) {
            $gh = $openideaGh
        } else {
            Write-Error "未找到 GitHub CLI (gh)。请先安装 GitHub CLI (https://cli.github.com/)。"
            exit 1
        }
    }
}

Write-Host "使用 gh: $gh" -ForegroundColor Cyan

& $gh auth status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "GitHub CLI 尚未登录，请先运行: `"$gh`" auth login" -ForegroundColor Yellow
    exit 1
}

$labels = @(
    @{ name = "bug";              color = "D73A4A"; description = "功能异常或缺陷" }
    @{ name = "enhancement";      color = "A2EEEF"; description = "新功能需求或体验改进" }
    @{ name = "triage:done";      color = "FBCA04"; description = "AI 或维护者已完成初审分析与回复" }
    @{ name = "needs-info";       color = "FBCA04"; description = "等待报告者补充复现信息（或 PR 补全验证说明）" }
    @{ name = "needs-decision";   color = "D93F0B"; description = "涉及产品/交互取舍，等待维护者拍板" }
    @{ name = "planned";          color = "0E8A16"; description = "维护者已确认纳入计划，允许进入开发/自动提 PR" }
    @{ name = "bot:pr-open";      color = "1D76DB"; description = "自动化智能体已创建关联 PR，等待评审" }
    @{ name = "needs-acceptance"; color = "FEF2C0"; description = "修复或实现已就绪，等待验证验收" }
    @{ name = "duplicate";        color = "CFD3D7"; description = "与现有 Issue 或 PR 重复" }
    @{ name = "wontfix";          color = "FFFFFF"; description = "暂不计划处理" }
)

foreach ($label in $labels) {
    Write-Host "同步标签 [$($label.name)] ..."
    & $gh label create $label.name `
        --repo $Repo `
        --color $label.color `
        --description $label.description `
        --force
}

Write-Host "全部标签已同步完成 ($Repo)。" -ForegroundColor Green
