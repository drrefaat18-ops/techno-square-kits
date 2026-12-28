# Puts one kit into a folder. Run by the assistant (see README.md) or by update.cmd inside the kit. Keep UTF-8 with BOM.
# -Kit trainer | reception    -To the folder that will hold the kit
# A second run is an update: the employee's own folders are never touched.
param([Parameter(Mandatory)][ValidateSet('trainer', 'reception')][string]$Kit, [Parameter(Mandatory)][string]$To,
  [string]$Zip = 'https://github.com/drrefaat18-ops/techno-square-kits/archive/refs/heads/main.zip', [switch]$NoIcons)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
if (-not (Test-Path -LiteralPath $To -PathType Container)) { throw "The folder does not exist: $To" }
$tmp = Join-Path $env:TEMP ('kit' + [Guid]::NewGuid().ToString('N')); [void](New-Item -ItemType Directory $tmp)
try {
  $file = Join-Path $tmp 'kits.zip'
  if ($Zip -match '^https:') { Invoke-WebRequest -UseBasicParsing -Uri $Zip -OutFile $file } else { Copy-Item -LiteralPath $Zip $file }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory($file, (Join-Path $tmp 'x'))
  $from = @(Get-ChildItem -LiteralPath (Join-Path $tmp 'x') -Recurse -Directory -Filter "$Kit-kit")[0].FullName
  $own = 'ذاكرتي', 'جاهز', 'حط هنا'
  foreach ($i in (Get-ChildItem -LiteralPath $from -Force)) {
    if ($i.Name -in $own) {      # new files only, nothing the employee has is replaced
      foreach ($f in (Get-ChildItem -LiteralPath $i.FullName -Recurse -File)) {
        $dst = Join-Path $To $f.FullName.Substring($from.Length + 1)
        if (-not (Test-Path -LiteralPath $dst)) { [void](New-Item -ItemType Directory -Force (Split-Path $dst)); Copy-Item -LiteralPath $f.FullName $dst }
      }
    } else { Copy-Item -LiteralPath $i.FullName $To -Recurse -Force }
  }
  Get-ChildItem -LiteralPath $To -Recurse -File -Force | Unblock-File
  if (-not $NoIcons) { & (Join-Path $To '.agents\icons.ps1') }
  if (-not (Test-Path -LiteralPath (Join-Path $To 'AGENTS.md'))) { throw 'the kit did not arrive' }
  Write-Output 'DONE: the kit is ready'
} finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
