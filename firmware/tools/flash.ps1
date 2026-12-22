# SchoolBell 4.2 처음 한 번 USB로 올리기 (Windows PowerShell). 컴파일 없이 미리 만든 파일만 씁니다.
#   powershell -ExecutionPolicy Bypass -File flash.ps1 -Port COM3 -Settings C:\sb4\SchoolBell\settings.h
# settings.h의 Wi-Fi와 토큰은 화면에 출력하지 않고 기기 coredump 영역에 잠깐 적습니다. 기기가 켜지며 NVS로 옮기고 지웁니다.
# 종 MP3 저장공간(spiffs)과 NVS는 건드리지 않습니다.
param(
  [string]$Port = "COM3",
  [string]$Settings = "C:\sb4\SchoolBell\settings.h",
  [string]$Ver = "4.2.0",
  [string]$Repo = "dahard1987-sketch/academy-dashboard"
)
$ErrorActionPreference = "Stop"
$dir = Join-Path $env:TEMP "schoolbell-$Ver"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

# 1) 미리 만든 파일 받기
$files = "bootloader.bin", "partitions.bin", "boot_app0.bin", "SchoolBell.bin"
foreach ($f in $files) {
  Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/$Repo/main/firmware/bin/$Ver/$f" -OutFile (Join-Path $dir $f)
}
Write-Host "downloaded"

# 2) esptool 찾기 (arduino-cli가 설치한 것)
$esptool = Get-ChildItem -Path "$env:LOCALAPPDATA\Arduino15\packages", "$env:USERPROFILE\.arduino15\packages", "C:\sb4" -Recurse -Filter esptool.exe -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $esptool) { throw "esptool.exe not found" }
Write-Host "esptool: $esptool"

# 3) 접속 정보 묶음 (출력하지 않음)
$src = Get-Content -Raw -Encoding UTF8 $Settings
function Get-Value($name) {
  $m = [regex]::Match($src, $name + '\s*=\s*"((?:[^"\\]|\\.)*)"')
  if (-not $m.Success) { throw "$name not found in settings.h" }
  return [regex]::Unescape($m.Groups[1].Value)
}
$enc = [System.Text.Encoding]::UTF8
$parts = @("SBCRED1", (Get-Value "WIFI_SSID"), (Get-Value "WIFI_PASSWORD"), (Get-Value "DEVICE_TOKEN"))
$bytes = New-Object System.Collections.Generic.List[byte]
foreach ($p in $parts) { $bytes.AddRange($enc.GetBytes($p)); $bytes.Add(0) }
if ($bytes.Count -gt 500) { throw "credentials too long" }
while ($bytes.Count % 16) { $bytes.Add(0) }
$cred = Join-Path $dir "cred.bin"
[System.IO.File]::WriteAllBytes($cred, $bytes.ToArray())

# 4) 쓰기
try {
  & $esptool --chip esp32s3 --port $Port --baud 921600 --before default_reset --after hard_reset write_flash `
    --flash_mode dio --flash_freq 80m --flash_size 8MB `
    0x0 (Join-Path $dir "bootloader.bin") 0x8000 (Join-Path $dir "partitions.bin") 0xe000 (Join-Path $dir "boot_app0.bin") `
    0x10000 (Join-Path $dir "SchoolBell.bin") 0x7F0000 $cred
  if ($LASTEXITCODE -ne 0) { throw "esptool failed ($LASTEXITCODE)" }
} finally {
  Remove-Item -Force $cred -ErrorAction SilentlyContinue
}
Write-Host "flashed"

# 5) 부팅 확인: 쓰기 뒤 다운로드 모드에 남는 경우가 있어 리셋하고 30초 안에 버전과 Wi-Fi 연결을 확인합니다.
& $esptool --chip esp32s3 --port $Port --after hard_reset chip_id | Out-Null
Start-Sleep -Seconds 2
$sp = New-Object System.IO.Ports.SerialPort $Port, 115200
$sp.DtrEnable = $false; $sp.RtsEnable = $false; $sp.ReadTimeout = 500
$ver = $false; $wifi = $false
try {
  $sp.Open()
  $end = (Get-Date).AddSeconds(30)
  while ((Get-Date) -lt $end -and -not ($ver -and $wifi)) {
    try { $line = $sp.ReadLine() } catch { continue }
    if ($line -match "SchoolBell $Ver") { $ver = $true; Write-Host $line.Trim() }
    if ($line -match "WiFi connected") { $wifi = $true; Write-Host "WiFi connected" }
  }
} finally { if ($sp.IsOpen) { $sp.Close() } }
if (-not $ver) { throw "device did not boot $Ver within 30s" }
if (-not $wifi) { throw "device booted but Wi-Fi not connected within 30s" }
Write-Host "OK"
