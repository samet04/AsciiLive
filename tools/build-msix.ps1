# Baut das MSIX-Paket für den Microsoft Store (nur unter Windows, braucht das Windows SDK).
# Name und Herausgeber stehen in store/identity.json (Partner Center → Produktidentität). Signiert wird das Paket vom Store.
param([Parameter(Mandatory)][string]$Source, [Parameter(Mandatory)][string]$Out)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$id = Get-Content "$root/store/identity.json" -Raw | ConvertFrom-Json
if ("$($id.name)$($id.publisher)$($id.publisherDisplayName)" -match 'TODO') { throw 'store/identity.json ist noch nicht ausgefüllt.' }
$version = ([xml](Get-Content "$root/src/AsciiLive/AsciiLive.csproj")).Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1
$esc = { param($s) [Security.SecurityElement]::Escape($s) }
$xml = (Get-Content "$root/store/AppxManifest.xml" -Raw).Replace('{{NAME}}', (& $esc $id.name)).Replace('{{PUBLISHER}}', (& $esc $id.publisher)).Replace('{{PUBLISHERNAME}}', (& $esc $id.publisherDisplayName)).Replace('{{VERSION}}', "$version.0")
[IO.File]::WriteAllText((Join-Path (Resolve-Path $Source) 'AppxManifest.xml'), $xml)
Copy-Item "$root/store/Assets" $Source -Recurse -Force
$bin = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
$dir = $bin.DirectoryName
# Verzeichnis der Symbolgrößen (resources.pri)
& "$dir\makepri.exe" createconfig /cf "$env:TEMP\priconfig.xml" /dq en-US /pv 10.0.0 /o; if ($LASTEXITCODE) { throw 'makepri createconfig' }
$pri = New-Item -ItemType Directory -Force "$env:TEMP\asciilive-pri"
Copy-Item "$Source/Assets" $pri -Recurse -Force; Copy-Item "$Source/AppxManifest.xml" $pri -Force
& "$dir\makepri.exe" new /pr $pri /cf "$env:TEMP\priconfig.xml" /mn "$pri\AppxManifest.xml" /of "$Source\resources.pri" /o; if ($LASTEXITCODE) { throw 'makepri new' }
& "$dir\makeappx.exe" pack /d $Source /p $Out /o; if ($LASTEXITCODE) { throw 'makeappx' }
