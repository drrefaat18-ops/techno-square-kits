# System lock for the staff kits. Runs before every model call and every tool call.
# Rule (owner, 2026-12-28): any ordinary website is fine; the academy's admin system is not. No tool may carry its address,
# and neither its address nor a password goes to the model. Commands on the computer stay off: they could reach the system unseen.
# Any error denies. Limit: if Windows PowerShell itself cannot start, the app goes on; the Deny rules set at install cover that.
# Keep this file saved as UTF-8 with BOM: Windows PowerShell 5.1 reads the Arabic wrongly without it.
$blocked = '^(run_command|manage_task|schedule|call_mcp_tool|mcp_.*)$'
$name = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('bXRlY2hzcXVhcmU='))   # not spelled out: this file is public
$link = 'admin\s*(\.|%2e|\[\.\]|\(\.\))\s*' + $name + '|said\s*(\.|%2e|\[\.\])\s*admin'
$secret = '(?<!\p{L})و?(ال)?(باسو{1,2}رد|باس(\s?وورد)?|كلم[ةه]\s?(السر|المرور)|رقم\s?(ال)?سر[يى]|password|pass)(?!\p{L})(\s(بتاع\S{0,3}|السيستم|هو|هي|is)){0,4}[\s:=]{0,10}(?=\S{0,60}[0-9٠-٩@#$!])[!-~٠-٩]{4,}'
$price = '\d{3,}\s*(جنيه|EGP|LE\b)|(?<!\d)01[0125]\d{8}(?!\d)'   # a learned job keeps the way of working, never a price or a phone
$own = '\.gemini|\.agents|guard\.ps1|hooks\.json|(^|[\\/])معلومات([\\/]|$)'   # the assistant never changes the lock, nor the files management ships
$msgLink = 'لينك السيستم مابيتبعتش للمساعد. الحل: محادثة جديدة من غير اللينك. الملفات بتنزل من زرار الاكسبورت.'
$msgSecret = 'كلمة السر مابتتكتبش هنا. الحل: محادثة جديدة من غيرها، وتغيير كلمة السر دي من السيستم.'
$msgOld = 'المحادثة دي فيها لينك السيستم أو كلمة سر من رسالة قديمة. الحل: محادثة جديدة من غيرهم. الشغل المحفوظ موجود.'
$msgTool = 'ممنوع تشغيل أوامر على الجهاز أو تعديل القفل أو ملفات المعلومات. كمّل بالملفات أو بالمواقع العادية.'
$msgPlace = 'الكتابة مسموحة في جاهز وذاكرتي بس. احفظ الملف في واحد منهم.'
$msgLearned = 'طريقة الشغل مايتكتبش فيها سعر ولا رقم تليفون ولا كلمة سر. شيل الرقم، واكتب مكانه اسم الملف اللي بيتقري منه.'
$msgError = 'القفل وقف بسبب عطل. لازم الإدارة تشوف الشاشة دي.'

function Write-Json($o) {
  $b = (New-Object System.Text.UTF8Encoding $false).GetBytes(($o | ConvertTo-Json -Depth 6 -Compress))
  $s = [Console]::OpenStandardOutput(); $s.Write($b, 0, $b.Length); $s.Flush()
}
function Stop-Prompt($m) {
  Write-Json @{ injectSteps = @(@{ errorMessage = @{ userMessage = $m } }); terminationBehavior = 'terminate' }
}

function Test-Place($path, $roots) {   # true only under the two folders of the opened project; '..' and an unknown folder fail
  if (-not $path -or -not $roots) { return $false }
  foreach ($r in @($roots)) {
    $r = [string]$r; if ($r -match '^file:') { $r = ([Uri]$r).LocalPath -replace '^[\\/]+(?=[A-Za-z]:)' }
    $full = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($r, ([string]$path).Trim('"')))
    foreach ($d in 'جاهز', 'ذاكرتي') {
      if ($full.StartsWith([System.IO.Path]::GetFullPath([System.IO.Path]::Combine($r, $d)) + '\', 'OrdinalIgnoreCase')) { return $true }
    }
  }
  return $false
}

function Get-OldRequests($path) {   # the app sends the whole chat every time, so a stopped message would come back with the next one
  $p = ([string]$path) -replace '^~', $env:USERPROFILE
  if (-not $path -or -not [System.IO.File]::Exists($p)) { return }
  $f = New-Object System.IO.FileStream($p, 'Open', 'Read', 'ReadWrite')
  $r = New-Object System.IO.StreamReader($f, [System.Text.Encoding]::UTF8)
  try {
    while ($null -ne ($l = $r.ReadLine())) {
      if ($l.Contains('"USER_INPUT"')) { ([string]($l | ConvertFrom-Json).content -split '</USER_REQUEST>')[0] }
    }
  } finally { $r.Dispose() }
}

$isTool = $args[0] -ne 'message'   # which event this is comes from hooks.json, so broken input is still answered in the right shape
try {
  $raw = (New-Object System.IO.StreamReader([Console]::OpenStandardInput(), [System.Text.Encoding]::UTF8)).ReadToEnd()
  $e = $raw | ConvertFrom-Json
  if (-not $e) { throw 'empty input' }
  if (-not $isTool) {
    $u = [string]$e.lastUserInput
    if ($u -match $link) { Stop-Prompt $msgLink }
    elseif ($u -match $secret) { Stop-Prompt $msgSecret }
    elseif (@(Get-OldRequests $e.transcriptPath) -match "$link|$secret") { Stop-Prompt $msgOld }
    else { Write-Json @{} }
  }
  else {
    $a = [string]($e.toolCall.args | ConvertTo-Json -Depth 8 -Compress)
    if (-not $e.toolCall.name -or [string]$e.toolCall.name -match $blocked) { Write-Json @{ decision = 'deny'; reason = $msgTool } }
    elseif ([string]$e.toolCall.name -in 'write_file', 'edit_file' -and [string]$e.toolCall.args.Path -match $own) { Write-Json @{ decision = 'deny'; reason = $msgTool } }
    elseif ([string]$e.toolCall.name -match 'write|edit|create_file|delete|move|rename|replace' -and -not (Test-Place $e.toolCall.args.Path $e.workspacePaths)) { Write-Json @{ decision = 'deny'; reason = $msgPlace } }
    elseif ([string]$e.toolCall.args.Path -match 'شغل اتعلمته' -and [string]$e.toolCall.name -ne 'read_file' -and $a -match "$price|$secret") { Write-Json @{ decision = 'deny'; reason = $msgLearned } }
    elseif ($a -match $link) { Write-Json @{ decision = 'deny'; reason = $msgLink } }
    else { Write-Json @{ decision = 'allow' } }
  }
}
catch {
  if ($isTool) { Write-Json @{ decision = 'deny'; reason = $msgError } } else { Stop-Prompt $msgError }
}
exit 0
