# Icon «الجاهز»: a page with every finished page, newest first. Keep UTF-8 with BOM.
$dir = Join-Path (Split-Path $PSScriptRoot) 'جاهز'
$rows = @(Get-ChildItem -LiteralPath $dir -Recurse -Filter *.html | ForEach-Object {
  $page = $_; $top = $page.Directory.FullName -eq $dir
  $new = if ($top) { $page.LastWriteTime } else { (Get-ChildItem -LiteralPath $page.Directory.FullName -File | Sort-Object LastWriteTime | Select-Object -Last 1).LastWriteTime }
  [PSCustomObject]@{ When = $new; Page = $page.LastWriteTime; Url = ([Uri]$page.FullName).AbsoluteUri; Name = $(if ($top) { $page.BaseName } else { $page.Directory.Name + $(if ($page.BaseName -ne 'الحصة') { '، ' + $page.BaseName }) }) }
} | Sort-Object When, Page -Descending)
$enc = { param($s) [Security.SecurityElement]::Escape($s) }
$body = if ($rows) { ($rows | ForEach-Object { '<a href="' + (& $enc $_.Url) + '"><b>' + (& $enc $_.Name) + '</b><span dir="ltr">' + $_.When.ToString('d/M') + '</span></a>' }) -join "`n" } else { '<p>لسه مفيش شغل جاهز.</p>' }
$out = Join-Path $env:TEMP 'kit-ready.html'
[IO.File]::WriteAllText($out, '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>الجاهز</title><style>body{font-family:"Segoe UI",Tahoma;background:#FFFDF0;color:#231F20;max-width:900px;margin:40px auto;padding:0 20px;font-size:24px}a{display:flex;justify-content:space-between;border:2px solid #231F20;border-radius:14px;background:#fff;color:inherit;text-decoration:none;padding:18px 26px;margin:14px 0}a:first-of-type{background:#FFED10}</style><h1>الشغل الجاهز</h1>' + $body + '</html>')
if ($args[0] -ne 'test') { Start-Process -FilePath $out }
