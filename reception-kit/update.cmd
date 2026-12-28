@powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; $f=Join-Path $env:TEMP 'kit-install.ps1'; Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/drrefaat18-ops/techno-square-kits/main/install.ps1' -OutFile $f; & $f -Kit reception -To (Get-Location).Path"
@pause
