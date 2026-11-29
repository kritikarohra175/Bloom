# bloom - build the add-on apps from the main index.html
# ------------------------------------------------------
# The planner and the four add-ons share one codebase. Always edit ONLY the
# main index.html, then run this script to refresh the add-on copies:
#
#     powershell -ExecutionPolicy Bypass -File build-addons.ps1
#
# Each copy gets: <base href="../"> (so icons, sw.js and links resolve from
# the bloom folder), window.BLOOM_EDITION, its own manifest, icons and URLs.

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding $false
$main = [IO.File]::ReadAllText((Join-Path $root 'index.html'), $utf8)
$site = 'https://kritikarohra175.github.io/Bloom/'
$dash = [char]0x2014

$apps = [ordered]@{
  gifts   = "bloom gifts $dash dates, gifts & events"
  study   = "bloom study $dash study planner"
  nourish = "bloom nourish $dash meals, workouts & diet"
  care    = "bloom care $dash health & cycle"
}

if ($main -notmatch '<!--EDITION:[^>]*-->') { throw 'EDITION marker not found in index.html' }

foreach ($ed in $apps.Keys) {
  $title = $apps[$ed]
  $html = $main
  $html = [regex]::Replace($html, '<!--EDITION:[^>]*-->', "<base href=`"../`">`r`n  <script>window.BLOOM_EDITION='$ed'</script>")
  $html = $html.Replace('<link rel="manifest" href="manifest.webmanifest">', "<link rel=`"manifest`" href=`"manifest-$ed.webmanifest`">")
  $html = $html.Replace('href="icons/apple-touch-icon.png"', "href=`"icons/$ed-apple.png`"")
  $html = $html.Replace('sizes="192x192" href="icons/icon-192.png"', "sizes=`"192x192`" href=`"icons/$ed-192.png`"")
  $html = $html.Replace("<link rel=`"canonical`" href=`"$site`">", "<link rel=`"canonical`" href=`"$site$ed/`">")
  $html = $html.Replace("<meta property=`"og:url`" content=`"$site`">", "<meta property=`"og:url`" content=`"$site$ed/`">")
  $html = [regex]::Replace($html, '<title>[^<]*</title>', "<title>$title</title>")
  $html = [regex]::Replace($html, '<meta property="og:title" content="[^"]*">', "<meta property=`"og:title`" content=`"$title`">")
  $html = [regex]::Replace($html, '<meta name="twitter:title" content="[^"]*">', "<meta name=`"twitter:title`" content=`"$title`">")
  $html = [regex]::Replace($html, '<meta name="apple-mobile-web-app-title" content="[^"]*">', "<meta name=`"apple-mobile-web-app-title`" content=`"bloom $ed`">")
  $dir = Join-Path $root $ed
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory $dir | Out-Null }
  [IO.File]::WriteAllText((Join-Path $dir 'index.html'), $html, $utf8)
  Write-Host "built $ed/index.html"
}
