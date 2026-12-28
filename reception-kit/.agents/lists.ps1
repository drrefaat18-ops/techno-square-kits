# Reception kit. Runs before the assistant answers: finds today's export in Downloads or «حط هنا», counts and sorts every row,
# and writes ذاكرتي/قايمة المتابعة.md for the assistant to read. No export, or nothing new: does nothing. It never stops a message.
# The counting is here and not with the assistant, because a model can skip a row. Keep UTF-8 with BOM.
param([string]$Kit = (Split-Path $PSScriptRoot), [string]$Downloads = '')
$ErrorActionPreference = 'Stop'
$out = Join-Path $Kit 'ذاكرتي\قايمة المتابعة.md'; $outCalls = Join-Path $Kit 'ذاكرتي\قايمة مكالمات الحملة.md'
$results = Join-Path $Kit 'ذاكرتي\نتايج المكالمات.md'; $plan = Join-Path $Kit 'معلومات\الحملة الجاية.md'
$leadLog = Join-Path $Kit 'ذاكرتي\متابعات العملاء.md'; $outLeads = Join-Path $Kit 'ذاكرتي\عملاء النهارده.md'; $perDay = 8
$staff = Join-Path $Kit 'ذاكرتي\أرقام الأكاديمية.md'; $notParents = @(if (Test-Path -LiteralPath $staff) { [regex]::Matches([IO.File]::ReadAllText($staff), '01[0125]\d{8}') | ForEach-Object { $_.Value } })      # staff numbers typed in parents' boxes
$today = (Get-Date).ToString('yyyy-MM-dd')

function Read-Book($path) {
  Add-Type -AssemblyName System.IO.Compression
  $fs = New-Object IO.FileStream($path, 'Open', 'Read', 'ReadWrite'); $zip = New-Object IO.Compression.ZipArchive($fs)
  try {
    $xml = { param($n) $e = $zip.GetEntry($n); if (-not $e) { return $null }; $r = New-Object IO.StreamReader($e.Open()); $x = New-Object Xml.XmlDocument; $x.LoadXml($r.ReadToEnd()); $r.Dispose(); $x }
    $shared = New-Object Collections.Generic.List[string]
    $s = & $xml 'xl/sharedStrings.xml'
    if ($s) { foreach ($si in $s.DocumentElement.ChildNodes) { $shared.Add((@($si.GetElementsByTagName('t', '*') | ForEach-Object { $_.InnerText }) -join '')) } }
    $rel = @{}; foreach ($r in (& $xml 'xl/_rels/workbook.xml.rels').DocumentElement.ChildNodes) { $rel[$r.Id] = 'xl/' + ($r.Target -replace '^/?(xl/)?') }
    $book = [ordered]@{}
    foreach ($sh in (& $xml 'xl/workbook.xml').GetElementsByTagName('sheet', '*')) {
      $rows = New-Object Collections.ArrayList
      foreach ($row in (& $xml $rel[$sh.GetAttribute('id', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')]).GetElementsByTagName('row', '*')) {
        $cells = @{}; $next = 0
        foreach ($c in $row.ChildNodes) {
          $i = $next; if ($c.r -match '^[A-Z]+') { $i = 0; foreach ($l in $Matches[0].ToCharArray()) { $i = $i * 26 + [int]$l - 64 }; $i-- }
          $v = $c.GetElementsByTagName('v', '*'); $kind = $c.GetAttribute('t')
          $text = if ($kind -eq 'inlineStr') { $c.InnerText } elseif ($v.Count) { if ($kind -eq 's') { $shared[[int]$v[0].InnerText] } else { $v[0].InnerText } } else { '' }
          $cells[$i] = ([string]$text -replace '<[^>]*>', ' ' -replace '\s+', ' ').Trim(); $next = $i + 1
        }
        [void]$rows.Add($cells)
      }
      $book[$sh.GetAttribute('name')] = $rows
    }
    return $book
  } finally { $zip.Dispose(); $fs.Dispose() }
}
function Find-Table($book, $need) {        # the rows under the first line that holds every needed heading
  foreach ($name in $book.Keys) {
    $rows = $book[$name]
    for ($i = 0; $i -lt $rows.Count; $i++) {
      $col = @{}
      foreach ($k in $need.Keys) { foreach ($c in ($rows[$i].Keys | Sort-Object)) { if (($rows[$i][$c] -replace '\s+', ' ') -match $need[$k]) { $col[$k] = $c; break } } }
      if ($col.Count -eq $need.Count) { return @{ Col = $col; Head = $rows[$i]; Rows = @($rows | Select-Object -Skip ($i + 1) | Where-Object { @($_.Values | Where-Object { $_ }).Count }) } }
    }
  }
}
function Get-Number($t) { $s = ([string]$t) -replace '[^\d.\-]'; $n = 0.0; if ($s -and [double]::TryParse($s, [Globalization.NumberStyles]::Any, [Globalization.CultureInfo]::InvariantCulture, [ref]$n)) { $n } else { $null } }
function Get-Phones($cells) {
  $list = @(); foreach ($c in $cells) { foreach ($p in ([string]$c -split '[/,;|]|\s-\s')) {
    $d = $p -replace '\D' -replace '^00'
    $n = if ($d -match '^(20)?0?(1[0125]\d{8})$') { '0' + $Matches[2] } elseif ($p -match '^\s*(\+|00)' -and $d -notmatch '^20' -and $d.Length -ge 10 -and $d.Length -le 15) { '+' + $d } else { '' }
    if ($n -and $list -notcontains $n -and $notParents -notcontains $n) { $list += $n } } }
  , $list
}
function Set-Families($rows) {             # rows that share any phone are one family
  $at = @{}; for ($i = 0; $i -lt $rows.Count; $i++) { $rows[$i].Family = $i }
  foreach ($r in $rows) { foreach ($p in $r.Phones) {
    if ($at.ContainsKey($p)) { $old = $r.Family; $new = $at[$p].Family; if ($old -ne $new) { foreach ($x in $rows) { if ($x.Family -eq $old) { $x.Family = $new } } } } else { $at[$p] = $r }
  } }
}
function Get-Results {                     # التاريخ | الطالب | النتيجة | الميعاد, written by the assistant; the last line of a child wins
  $h = @{}; if (Test-Path -LiteralPath $results) { foreach ($l in [IO.File]::ReadAllLines($results)) { $p = @($l -split '\|' | ForEach-Object { $_.Trim() }); if ($p.Count -ge 3 -and $p[0] -match '^\d{4}-\d\d-\d\d$') { $h[$p[1]] = @{ On = $p[0]; Result = $p[2]; Date = $(if ($p.Count -gt 3) { $p[3] }) } } } }
  $h
}
function Save-Text($path, $lines) { [IO.File]::WriteAllText($path, (($lines -join "`n") + "`n"), (New-Object Text.UTF8Encoding $false)) }
function Get-Reasons($title, $rows, $field) {
  if ($rows.Count) { ''; "## $title ($($rows.Count))"; $rows | Group-Object { $_[$field] } | ForEach-Object { "- $($_.Name) ($($_.Count)): " + (($_.Group | ForEach-Object { if ($_.Name) { $_.Name } else { 'سطر من غير اسم' } }) -join '، ') } }
}

function Write-Follow($t) {
  $c = $t.Col; $rows = New-Object Collections.ArrayList; $seen = @{}
  foreach ($x in $t.Rows) {
    if (-not $x[$c.name] -and -not $x[$c.session] -and (-not $x[$c.cohort] -or $x[$c.cohort] -match 'total')) { continue }      # the sheet's own total line
    $r = @{ Name = $x[$c.name]; Cohort = $x[$c.cohort]; Session = $x[$c.session]; Status = $x[$c.status]; Total = Get-Number $x[$c.total]; Paid = Get-Number $x[$c.paid]; Now = Get-Number $x[$c.now]; Later = Get-Number $x[$c.later]; Phones = Get-Phones @($x[$c.mp], $x[$c.fp], $x[$c.sp]) }
    $ok = $r.Session -match '(\d+)\s*/\s*(\d+)'; if ($ok) { $r.N = [int]$Matches[1]; $r.Of = [int]$Matches[2]; $r.Left = $r.Of - $r.N }
    $owe = $r.Total - $r.Paid; $key = "$($r.Name)|$($r.Cohort)"
    if (-not $r.Name) { $r.Review = 'سطر من غير اسم طالب' }
    elseif ($seen[$key]) { $r.Review = 'نفس الطالب مكرر في نفس الجروب' }
    elseif ($r.Status -match 'starts? soon|not started') { $r.Out = 'الجروب لسه مابدأش' }
    elseif ($r.Status -match 'hold|stop|cancel|inactive|deactiv|drop') { $r.Out = 'موقوف في السيستم' }
    elseif (-not $ok -or $r.N -gt $r.Of) { $r.Review = 'رقم الحصة مش مقروء' }
    elseif (-not $r.Total -or $null -in $r.Paid, $r.Now, $r.Later) { $r.Review = 'المبالغ ناقصة في السيستم' }
    elseif ($owe -lt 0) { $r.Review = 'مدفوع أكتر من المطلوب' }
    elseif ([Math]::Abs($owe - $r.Now - $r.Later) -gt 1) { $r.Review = 'المدفوع والباقي مش بيجمعوا على الإجمالي' }
    else {
      if ($owe -gt 0 -and (($r.N -ge 4 -and $r.Paid -eq 0) -or ($r.Left -le 2 -and $r.Paid -le $r.Total / 2))) { $r.Money = 'urgent' } elseif ($r.Now -gt 0 -and $r.N -ge 4) { $r.Money = 'follow' }
      if ($r.Left -le 2) { $r.End = 'soon' } elseif ($r.Left -le 4) { $r.End = 'watch' }
      if (-not $r.Money -and -not $r.End) { $r.Out = if ($r.Now -gt 0) { 'لسه قبل الحصة الرابعة' } elseif ($owe -gt 0) { 'مفيش مطلوب منه دلوقتي' } else { 'دافع كله، ولسه بدري على آخر المستوى' } }
    }
    $seen[$key] = 1; [void]$rows.Add($r)
  }
  Set-Families $rows
  $past = Get-Results; $on = @($rows | Where-Object { $_.Money -or $_.End }); $review = @($rows | Where-Object { $_.Review }); $left = @($rows | Where-Object { $_.Out })
  if ($rows.Count -ne $on.Count + $review.Count + $left.Count) { throw 'rows do not add up' }
  $groups = [ordered]@{ due = 'وعدوا بميعاد وجه وقته'; urgent = 'فلوس، مستعجل'; follow = 'فلوس، عليهم مطلوب دلوقتي'; soon = 'آخر المستوى، باقي حصتين أو أقل'; watch = 'آخر المستوى، باقي 3 أو 4'; done = 'اتكلموا النهارده' }
  $put = @{}; foreach ($k in $groups.Keys) { $put[$k] = @() }
  foreach ($f in ($on | Group-Object { $_.Family })) {
    $was = $f.Group | ForEach-Object { $past[$_.Name] } | Where-Object { $_ } | Sort-Object { $_.On } | Select-Object -Last 1
    $k = if ($was -and $was.On -eq $today) { 'done' } elseif ($was -and $was.Date -and $was.Date -le $today) { 'due' } elseif ($was -and $was.Date) { 'wait' } else { foreach ($g in 'urgent', 'follow', 'soon', 'watch') { if ($f.Group | Where-Object { $_.Money -eq $g -or $_.End -eq $g }) { $g; break } } }
    if ($k -eq 'wait') { $k = 'later'; if (-not $put['later']) { $put['later'] = @() } }
    $put[$k] += , @{ Rows = $f.Group; Was = $was }
  }
  $groups['later'] = 'وعدوا بميعاد لسه ماجاش، ماتكلميهمش'
  $total = @($put.Values | ForEach-Object { $_ }).Count
  $lines = @('# قايمة المتابعة', '', "يوم: $today", "العدد: قريت $($rows.Count) سطر = $($on.Count) في القايمة + $($review.Count) محتاج مراجعة + $($left.Count) برّه.", "المكالمات: $total أسرة. كل رقم تحت أسرة واحدة ومكالمة واحدة."); $n = 0
  foreach ($k in $groups.Keys) {
    if (-not $put[$k]) { continue }
    $lines += '', "## $($groups[$k]) ($(@($put[$k]).Count))"
    foreach ($f in $put[$k]) {
      $n++; $ph = @($f.Rows | ForEach-Object { $_.Phones })[0]; $sum = ($f.Rows | ForEach-Object { if ($_.Money) { $_.Now } else { 0 } } | Measure-Object -Sum).Sum
      $lines += "$n. " + (($f.Rows | ForEach-Object { $_.Name }) -join ' + ') + ' | رقم: ' + $(if ($ph) { $ph } else { 'مفيش رقم صالح، يتصلّح في السيستم' }) + $(if ($sum) { " | المطلوب دلوقتي: $sum جنيه" })
      foreach ($r in $f.Rows) { $lines += "   - $($r.Name): $($r.Cohort)، الحصة $($r.N) من $($r.Of)، دفع $($r.Paid) من $($r.Total)" + $(if ($r.End) { '، المستوى قرب يخلص' }) }
      if ($f.Was) { $lines += "   - آخر مكالمة $($f.Was.On): $($f.Was.Result) $($f.Was.Date)" }
    }
  }
  Save-Text $out ($lines + (Get-Reasons 'محتاج مراجعة في السيستم' $review 'Review') + (Get-Reasons 'برّه القايمة' $left 'Out'))
}

function Write-Calls($t) {                 # ages and day come from the campaign file that management fills
  $p = if (Test-Path -LiteralPath $plan) { [IO.File]::ReadAllText($plan) } else { '' }
  if ($p -notmatch 'السن من كام لكام:\D*(\d+)\D+(\d+)') { return }; $from = [int]$Matches[1]; $to = [int]$Matches[2]
  if ($p -notmatch 'اليوم والساعة:.*?(\d{4})-(\d\d)-(\d\d)') { return }; $day = Get-Date -Year $Matches[1] -Month $Matches[2] -Day $Matches[3]
  $c = $t.Col; $ph = @($t.Head.Keys | Where-Object { $t.Head[$_] -match 'phone|mobile|تليفون|موبايل' } | Sort-Object { if ($t.Head[$_] -match 'mother|father|parent|guardian') { 0 } else { 1 } }, { $_ })
  $rows = New-Object Collections.ArrayList; $seen = @{}
  foreach ($x in $t.Rows) {
    $r = @{ Name = $x[$c.name]; Phones = Get-Phones @($ph | ForEach-Object { $x[$_] }) }; $b = $null; $v = [string]$x[$c.dob]
    if ($v -match '^\d{5}(\.\d+)?$') { $b = [DateTime]::FromOADate([double]$v) } elseif ($v -match '^(\d{4})[-/](\d{1,2})[-/](\d{1,2})') { try { $b = Get-Date -Year $Matches[1] -Month $Matches[2] -Day $Matches[3] } catch { } }
    if ($b) { $r.Age = [Math]::Floor(($day - $b).TotalDays / 365.25) }
    $key = "$($r.Name)|$(@($r.Phones)[0])"
    if (-not $r.Name) { $r.Out = 'سطر من غير اسم' } elseif ($seen[$key]) { $r.Out = 'متسجل مرتين' } elseif ($x[$c.status] -and $x[$c.status] -notmatch '^(active|1|نشط|مفعل)') { $r.Out = 'مش نشط' }
    elseif ($null -eq $r.Age -or $r.Age -lt 2 -or $r.Age -gt 60) { $r.Age = $null } elseif ($r.Age -lt $from -or $r.Age -gt $to) { $r.Out = 'برّه السن' }
    $seen[$key] = 1; [void]$rows.Add($r)
  }
  Set-Families $rows; $on = @($rows | Where-Object { -not $_.Out }); $n = 0; $fam = @($on | Group-Object { $_.Family })
  $lines = @('# قايمة مكالمات الحملة', '', "يوم: $today", "السن يوم المسابقة: من $from لـ $to", "العدد: قريت $($rows.Count) سطر = $($on.Count) في القايمة + $($rows.Count - $on.Count) برّه.", "المكالمات: $($fam.Count) أسرة.", '')
  foreach ($f in $fam) { $n++; $p1 = @($f.Group | ForEach-Object { $_.Phones })[0]; $lines += "$n. " + (($f.Group | ForEach-Object { $_.Name + $(if ($null -eq $_.Age) { ' (السن مش مكتوب، اسألي عليه)' } else { " ($($_.Age) سنين)" }) }) -join ' + ') + ' | رقم: ' + $(if ($p1) { $p1 } else { 'مفيش رقم صالح' }) }
  $lines += '', '## برّه القايمة'; $lines += @($rows | Where-Object { $_.Out } | Group-Object { $_.Out } | ForEach-Object { "- $($_.Name): $($_.Count)" })
  Save-Text $outCalls $lines
}

function Write-Leads {                      # new families: today's calls, the promised ones first, then old enquiries from the file management sent
  $log = [ordered]@{}; $today8 = 0
  if (Test-Path -LiteralPath $leadLog) { foreach ($l in [IO.File]::ReadAllLines($leadLog)) { $p = @($l -split '\|' | ForEach-Object { $_.Trim() }); if ($p.Count -ge 4 -and $p[0] -match '^\d{4}-\d\d-\d\d$') { $ph = (Get-Phones @($p[2])) | Select-Object -First 1; $id = if ($ph) { $ph } else { $p[1] }; $log[$id] = @{ On = $p[0]; Name = $p[1]; Phone = $p[2]; Result = $p[3]; Date = $(if ($p.Count -gt 4) { $p[4] }) } } } }
  $due = @($log.Values | Where-Object { $_.Date -match '^\d{4}-' -and $_.Date -le $today -and $_.On -ne $today } | Sort-Object { $_.Date }); $said = @($log.Values | Where-Object { $_.On -eq $today }).Count
  $none = @($log.Values | Where-Object { -not $_.Date -and $_.Result -notmatch 'اشترك|مش عايز|رقم غلط' })
  $old = New-Object Collections.ArrayList; $seen = @{}; $read = 0
  foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Kit 'حط هنا') -Filter 'عملاء*.csv' -File -ErrorAction SilentlyContinue)) { foreach ($x in (Import-Csv -LiteralPath $f.FullName -Encoding UTF8)) { $read++; $ph = (Get-Phones @($x.'الرقم')) | Select-Object -First 1; if ($ph -and -not $log.Contains($ph) -and -not $seen[$ph]) { $seen[$ph] = 1; [void]$old.Add($x) } } }
  $room = [Math]::Max(0, $perDay - $due.Count - $said); $now = @($old | Select-Object -First $room); $n = 0
  $lines = @('# عملاء النهارده', '', "يوم: $today", "اتكلموا النهارده: $said. ميعادهم جه: $($due.Count). قدام لسه ماتكلموش: $($old.Count) من $read.")
  if ($none.Count) { $lines += '', "## من غير ميعاد جاي، لازم يتكتب ($($none.Count))"; $lines += @($none | ForEach-Object { "- $($_.Name) | $($_.Phone) | $($_.Result)" }) }
  if ($due.Count) { $lines += '', "## ميعادهم جه ($($due.Count))"; foreach ($d in $due) { $n++; $lines += "$n. $($d.Name) | رقم: $($d.Phone) | آخر مرة $($d.On): $($d.Result) | الميعاد $($d.Date)" } }
  if ($now.Count) { $lines += '', "## عملاء قدام ($($now.Count))"; foreach ($x in $now) { $n++; $lines += "$n. $($x.'ولي الأمر') | رقم: $($x.'الرقم') | الطفل: $($x.'الطفل') | $($x.'اللي نعرفه')" } }
  Save-Text $outLeads $lines
}

try {
  if (-not $Downloads) { $Downloads = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path }
  $mark = Join-Path $env:TEMP ('kit-lists-' + ($Kit.ToLower().GetHashCode()) + '.txt'); $done = if (Test-Path $mark) { [IO.File]::ReadAllText($mark) } else { '' }
  $files = @($Downloads, (Join-Path $Kit 'حط هنا') | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { Get-ChildItem -LiteralPath $_ -Filter *.xlsx -File } | Where-Object { $_.LastWriteTime.Date -eq (Get-Date).Date -and $_.Name -notlike '~*' } | Sort-Object LastWriteTime -Descending | Select-Object -First 6)
  $state = $today + '|' + (@($files + @(@($results, $plan, $leadLog, $staff) + @(Get-ChildItem -LiteralPath (Join-Path $Kit 'حط هنا') -Filter 'عملاء*.csv' -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { Get-Item -LiteralPath $_ }) | ForEach-Object { $_.Name + $_.LastWriteTime.Ticks }) -join '|')
  if ($state -ne $done) {
    $follow = $null; $calls = $null
    foreach ($f in $files) {
      try { $book = Read-Book $f.FullName } catch { continue }
      if (-not $follow) { $follow = Find-Table $book ([ordered]@{ cohort = '^cohort$'; session = '^session$'; name = '^student name$'; sp = '^student phone$'; mp = '^mother phone$'; fp = '^father phone$'; total = '^course total$'; paid = '^already paid$'; now = '^pay now$'; later = '^pay later$'; status = '^status$' }) }
      if (-not $calls) { $calls = Find-Table $book ([ordered]@{ name = '^((student |full )?name|الاسم.*)$'; dob = 'birth|dob|ميلاد'; phone = 'phone|mobile|تليفون|موبايل'; status = 'status|الحال' }) }
    }
    if ($follow) { Write-Follow $follow } else { Save-Text $out @('# قايمة المتابعة', '', "يوم: $today", 'مفيش ملف متأخرات نازل النهارده.') }
    if ($calls) { Write-Calls $calls } else { Save-Text $outCalls @('# قايمة مكالمات الحملة', '', "يوم: $today", 'مفيش ملف طلاب نازل النهارده.') }
    Write-Leads
    [IO.File]::WriteAllText($mark, $state)
  }
} catch {
  try { Save-Text $out @('# قايمة المتابعة', '', "يوم: $today", 'الملف ماتقراش صح. ماتطلّعش قايمة منه. لازم الإدارة تشوفه.') } catch { }
  if ($env:KIT_TEST) { [Console]::Error.WriteLine($_.Exception.Message + ' line ' + $_.InvocationInfo.ScriptLineNumber) }
}
[Console]::Out.Write('{}')
exit 0
