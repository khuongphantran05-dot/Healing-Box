# =============================================================================
# Script đóng gói thư mục Web thành web_assets.h (Gzip PROGMEM)
# Tự động nhận diện thư mục 'web' (cấu trúc GitHub) hoặc 'Healing_Box_Web'
# =============================================================================
$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$parent1 = Split-Path -Parent $scriptDir
$parent2 = Split-Path -Parent $parent1

if (Test-Path (Join-Path $parent1 'Healing_Box_Web')) {
  $webDir = Join-Path $parent1 'Healing_Box_Web'
} elseif (Test-Path (Join-Path $parent2 'web')) {
  $webDir = Join-Path $parent2 'web'
} else {
  throw 'Không tìm thấy thư mục web hoặc Healing_Box_Web!'
}

$outHeader = Join-Path $scriptDir 'web_assets.h'

$files = @(
  @{ File = 'index.html';      Var = 'ASSET_INDEX_HTML' },
  @{ File = 'style.css';       Var = 'ASSET_STYLE_CSS' },
  @{ File = 'script.js';       Var = 'ASSET_SCRIPT_JS' },
  @{ File = 'game.js';         Var = 'ASSET_GAME_JS' },
  @{ File = 'esp32-bridge.js'; Var = 'ASSET_BRIDGE_JS' }
)

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('#pragma once')
[void]$sb.AppendLine('#include <Arduino.h>')
[void]$sb.AppendLine('// Auto-generated Gzip-compressed Web Assets')
[void]$sb.AppendLine('')

foreach ($item in $files) {
  $fullPath = Join-Path $webDir $item.File
  if (-not (Test-Path $fullPath)) {
    throw "Missing web file: $fullPath"
  }

  $rawBytes = [System.IO.File]::ReadAllBytes($fullPath)
  $ms = New-Object System.IO.MemoryStream
  $gzip = New-Object System.IO.Compression.GZipStream($ms, [System.IO.Compression.CompressionLevel]::Optimal)
  $gzip.Write($rawBytes, 0, $rawBytes.Length)
  $gzip.Close()
  $gzBytes = $ms.ToArray()
  $ms.Close()

  [void]$sb.AppendLine("// $($item.File): $($rawBytes.Length) bytes -> $($gzBytes.Length) bytes (gzip)")
  [void]$sb.AppendLine("const size_t $($item.Var)_LEN = $($gzBytes.Length);")
  [void]$sb.Append("const uint8_t $($item.Var)[] PROGMEM = {")

  for ($i = 0; $i -lt $gzBytes.Length; $i++) {
    if ($i % 20 -eq 0) {
      [void]$sb.AppendLine('')
      [void]$sb.Append('  ')
    }
    [void]$sb.AppendFormat('0x{0:X2}', $gzBytes[$i])
    if ($i -lt $gzBytes.Length - 1) {
      [void]$sb.Append(',')
    }
  }

  [void]$sb.AppendLine('')
  [void]$sb.AppendLine('};')
  [void]$sb.AppendLine('')
  Write-Output "Packed $($item.File): $($rawBytes.Length) -> $($gzBytes.Length) bytes"
}

[System.IO.File]::WriteAllText($outHeader, $sb.ToString(), [System.Text.Encoding]::UTF8)
Write-Output "SUCCESS: Generated $outHeader"
