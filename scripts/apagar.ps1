# Apaga el sistema del monitor de bomba:
#   1. Manda apagar la bomba
#   2. Cierra el backend (puerto 3000) y Vite (5173)
#   3. Cierra el broker MQTT (puerto 1883)
# MongoDB se queda encendido (es un servicio de Windows y no estorba).
# Uso: powershell -ExecutionPolicy Bypass -File scripts\apagar.ps1

Write-Host "`n=== Monitor de bomba: apagado ===`n" -ForegroundColor Cyan

function Cerrar-Puerto($puerto, $nombre) {
  $procesos = (Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue).OwningProcess |
    Sort-Object -Unique
  if (-not $procesos) { Write-Host "  [OK] $nombre ya estaba apagado" -ForegroundColor Green; return }
  foreach ($id in $procesos) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
  Write-Host "  [OK] $nombre apagado" -ForegroundColor Green
}

# 1. Primero la bomba (mientras el backend y el broker siguen vivos)
try {
  Invoke-RestMethod 'http://localhost:3000/api/bomba' -Method Post -ContentType 'application/json' `
    -Body '{"dispositivo":"esp32-01","encender":false}' -TimeoutSec 3 | Out-Null
  Write-Host '  [OK] Orden de apagar la bomba enviada' -ForegroundColor Green
  Start-Sleep 2
} catch {
  Write-Host '  ...  No se pudo mandar la orden (el backend ya estaba apagado). Si la bomba sigue prendida, desconecta el USB del Arduino.' -ForegroundColor Yellow
}

# 2 y 3. Servidores
Cerrar-Puerto 3000 'Backend'
Cerrar-Puerto 5173 'Vite'
Cerrar-Puerto 1883 'Broker MQTT'

Write-Host "`nListo. Ya puedes desconectar los USB del ESP32 y del Arduino.`n" -ForegroundColor Cyan
