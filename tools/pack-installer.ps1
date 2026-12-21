# Setup-EXE zusammensetzen (wie tools/pack_installer.py, für Windows / GitHub Actions):
#   pwsh tools/pack-installer.ps1 -Stub <AsciiLiveSetup.exe> -Source <App-Ordner> -Version 1.3.0 -Out <Ausgabe.exe>
param([string]$Stub, [string]$Source, [string]$Version, [string]$Out)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$tmpZip = [System.IO.Path]::GetTempFileName()
Remove-Item $tmpZip
$zip = [System.IO.Compression.ZipFile]::Open($tmpZip, "Create")
try {
    $meta = $zip.CreateEntry("_setup.json")
    $w = New-Object System.IO.StreamWriter($meta.Open())
    $w.Write("{""version"": ""$Version""}")
    $w.Dispose()
    $root = (Resolve-Path $Source).Path.TrimEnd('\') + '\'
    Get-ChildItem $Source -Recurse -File | Sort-Object FullName | ForEach-Object {
        $rel = $_.FullName.Substring($root.Length).Replace('\', '/')
        [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal)
    }
} finally { $zip.Dispose() }

$stubBytes = [System.IO.File]::ReadAllBytes((Resolve-Path $Stub).Path)
$fs = [System.IO.File]::Create($Out)
try {
    $fs.Write($stubBytes, 0, $stubBytes.Length)
    $zs = [System.IO.File]::OpenRead($tmpZip); $zs.CopyTo($fs); $zs.Dispose()
    $len = [BitConverter]::GetBytes([Int64]$stubBytes.Length)
    $fs.Write($len, 0, 8)
    $magic = [System.Text.Encoding]::ASCII.GetBytes("ASCIILV1")
    $fs.Write($magic, 0, 8)
} finally { $fs.Dispose() }
Remove-Item $tmpZip
"{0}: {1:N1} MB" -f $Out, ((Get-Item $Out).Length / 1MB)
