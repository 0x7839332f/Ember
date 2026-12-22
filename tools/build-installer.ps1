param([switch]$SkipRuntimeBuild,[string]$RuntimeDirectory='dist/installer-runtime/Ember-win32-x64')
$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
 if(-not $SkipRuntimeBuild){& (Join-Path $PSScriptRoot 'package.ps1') -OutDirectory 'dist/installer-runtime';if($LASTEXITCODE -ne 0){throw 'Runtime packaging failed'}}
 $runtime=(Resolve-Path -LiteralPath $RuntimeDirectory).Path
 $version=(Get-Content package.json -Raw|ConvertFrom-Json).version
 $output=Join-Path $projectRoot "dist/Ember-$version-Setup.exe"
 & (Join-Path $PSScriptRoot 'installer/build.ps1') -Runtime $runtime -Version $version -Output $output -Work (Join-Path $projectRoot 'tools/build-deps/setup-work')
 # The update ZIP is made from this folder next, so it carries the matching uninstaller.
 if(-not(Test-Path -LiteralPath (Join-Path $runtime 'Uninstall.exe'))){throw 'Update archive uninstaller missing'}
 $hash=(Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant()
 [IO.File]::WriteAllText("$output.sha256","$hash  $([IO.Path]::GetFileName($output))`n")
 Get-Item -LiteralPath $output | Select-Object FullName,Length
}finally{Pop-Location}
