# Compatibility wrapper for the portable Node regression runner.
#   powershell -ExecutionPolicy Bypass -File tests\run.ps1 -Only icims
param([string]$Before = "HEAD", [string]$Only = "", [int]$BudgetMs = 1800000)

$ErrorActionPreference = "Stop"
$runner = Join-Path $PSScriptRoot "run.js"
$runnerArgs = @("--before", $Before, "--budget-ms", "$BudgetMs")
if ($Only) { $runnerArgs += @("--only", $Only) }
& node $runner @runnerArgs
exit $LASTEXITCODE
