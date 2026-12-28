# Puts the kit's icons on the desktop. Run once by whoever installs (install.cmd). Keep UTF-8 with BOM.
param([string]$To = [Environment]::GetFolderPath('Desktop'))
$ErrorActionPreference = 'Stop'
$kit = Split-Path $PSScriptRoot
function New-Link($name, $target, $arg, $icon) {   # the shortcut maker breaks Arabic names, so it saves an English one and the file is renamed
  $tmp = Join-Path $env:TEMP ('kit' + [Guid]::NewGuid().ToString('N') + '.lnk')
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($tmp)
  $s.TargetPath = $target; $s.Arguments = $arg; $s.WindowStyle = 7; if ($icon) { $s.IconLocation = $icon }; $s.Save()
  Move-Item -LiteralPath $tmp -Destination (Join-Path $To "$name.lnk") -Force
}
$app = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
if (Test-Path $app) { New-Link 'شغلي' $app '' '' } else { Write-Output 'Antigravity is not installed yet: install it, then run this again' }
$list = "& '$((Join-Path $PSScriptRoot 'list.ps1') -replace "'", "''")'"
New-Link 'الجاهز' "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ' + [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($list))) "$env:SystemRoot\System32\imageres.dll,-102"
Write-Output "icons are in $To"
