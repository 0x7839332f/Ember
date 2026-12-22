# Builds Uninstall.exe into the application folder, packs the folder and builds
# Setup.exe around it. Used by tools/build-installer.ps1 and the setup tests.
param([Parameter(Mandatory)][string]$Runtime,[Parameter(Mandatory)][string]$Version,[Parameter(Mandatory)][string]$Output,[string]$Work)
$ErrorActionPreference='Stop'
if($Version -notmatch '^\d+\.\d+\.\d+$'){throw 'A stable version is required'}
$here=$PSScriptRoot;$root=Split-Path -Parent (Split-Path -Parent $here)
$runtime=(Resolve-Path -LiteralPath $Runtime).Path
if(-not $Work){$Work=Join-Path ([IO.Path]::GetTempPath()) ('ember-setup-'+[Guid]::NewGuid().ToString('N'))}
New-Item -ItemType Directory -Force $Work | Out-Null
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$icon=Join-Path $root 'src\icon.ico'
$sources=@((Join-Path $here 'setup.cs'),(Join-Path $here 'look.cs'),(Join-Path $here 'payload.cs'),(Join-Path $Work 'version.cs'))
"[assembly: System.Reflection.AssemblyVersion(`"$Version.0`")][assembly: System.Reflection.AssemblyFileVersion(`"$Version.0`")][assembly: System.Reflection.AssemblyProduct(`"Ember`")][assembly: System.Reflection.AssemblyTitle(`"Ember Setup`")][assembly: System.Reflection.AssemblyCompany(`"Ember contributors`")][assembly: System.Reflection.AssemblyCopyright(`"Ember contributors, GPL-3.0-or-later`")]" | Set-Content -Encoding UTF8 (Join-Path $Work 'version.cs')
$common=@('/nologo','/target:winexe','/platform:anycpu','/optimize+','/reference:System.Web.Extensions.dll','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',"/win32icon:$icon")
# The uninstaller knows exactly the files of this version.
Remove-Item -LiteralPath (Join-Path $runtime 'Uninstall.exe') -Force -ErrorAction SilentlyContinue
$list=Join-Path $Work 'files.txt'
node (Join-Path $here 'files.js') $runtime $list
if($LASTEXITCODE -ne 0){throw 'Uninstall file list failed'}
& $csc @common "/resource:$list,Ember.Files" "/out:$(Join-Path $Work 'Uninstall.exe')" @sources
if($LASTEXITCODE -ne 0){throw 'Uninstaller build failed'}
Copy-Item -LiteralPath (Join-Path $Work 'Uninstall.exe') -Destination (Join-Path $runtime 'Uninstall.exe')
& $csc /nologo /target:exe /optimize+ /reference:System.Web.Extensions.dll "/out:$(Join-Path $Work 'pack.exe')" (Join-Path $here 'pack.cs') (Join-Path $here 'payload.cs')
if($LASTEXITCODE -ne 0){throw 'Packer build failed'}
$payload=Join-Path $Work 'payload.bin'
& (Join-Path $Work 'pack.exe') $runtime $payload $Version
if($LASTEXITCODE -ne 0){throw 'Packing failed'}
& $csc @common "/resource:$payload,Ember.Payload" "/out:$Output" @sources
if($LASTEXITCODE -ne 0){throw 'Setup build failed'}
Remove-Item -LiteralPath $payload -Force
