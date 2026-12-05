# Arranca todo el sistema del monitor de bomba en Windows:
#   MongoDB, broker Mosquitto, backend (y frontend en desarrollo)
# Uso (desde la carpeta del proyecto):
#   powershell -ExecutionPolicy Bypass -File scripts\iniciar.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\iniciar.ps1 -Dev   (con Vite para desarrollo)
param([switch]$Dev)

$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$mosquitto = 'C:\Program Files\mosquitto\mosquitto.exe'

function Escribir-Ok($texto) { Write-Host "  [OK] $texto" -ForegroundColor Green }
function Escribir-Mal($texto) { Write-Host "  [!!] $texto" -ForegroundColor Red }
function Escribir-Info($texto) { Write-Host "  ...  $texto" -ForegroundColor Yellow }
function Puerto-Abierto($puerto) {
  return [bool](Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue)
}

Write-Host "`n=== Monitor de bomba: arranque ===`n" -ForegroundColor Cyan

# 1. Archivos de configuracion
if (-not (Test-Path '.env')) { Escribir-Mal 'Falta el archivo .env (copiar .env.example)'; exit 1 }
if (-not (Test-Path 'mosquitto\passwd')) { Escribir-Mal 'Falta mosquitto\passwd (ver README)'; exit 1 }
if (-not (Test-Path 'node_modules')) { Escribir-Info 'Instalando dependencias...'; npm install }
Escribir-Ok 'Configuracion encontrada'

# 2. IP de la computadora (el ESP32 la tiene grabada en secrets.h)
$ip = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi' -ErrorAction SilentlyContinue).IPAddress
$secrets = 'firmware\include\secrets.h'
if (Test-Path $secrets) {
  $ipEsp = ([regex]::Match((Get-Content $secrets -Raw), 'MQTT_HOST "([\d\.]+)"')).Groups[1].Value
  if ($ip -eq $ipEsp) { Escribir-Ok "IP de la computadora $ip (coincide con el ESP32)" }
  else { Escribir-Mal "La IP de la computadora es $ip pero el ESP32 busca el broker en $ipEsp. Hay que actualizar secrets.h y subir el firmware." }
}

# 3. MongoDB
if (Puerto-Abierto 27017) { Escribir-Ok 'MongoDB corriendo' }
else {
  Escribir-Info 'Arrancando MongoDB...'
  Start-Service MongoDB -ErrorAction SilentlyContinue
  Start-Sleep 3
  if (Puerto-Abierto 27017) { Escribir-Ok 'MongoDB corriendo' }
  else { Escribir-Mal 'MongoDB no arranco. Abrir PowerShell como administrador y correr: Start-Service MongoDB' }
}

# 4. Broker MQTT (Mosquitto con la configuracion del proyecto)
if (Puerto-Abierto 1883) { Escribir-Ok 'Broker MQTT ya estaba corriendo (puerto 1883)' }
else {
  Escribir-Info 'Arrancando broker MQTT...'
  Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle='Broker MQTT'; Set-Location '$raiz'; & '$mosquitto' -c mosquitto/mosquitto.conf -v"
  Start-Sleep 3
  if (Puerto-Abierto 1883) { Escribir-Ok 'Broker MQTT corriendo (puerto 1883)' }
  else { Escribir-Mal 'El broker no arranco. Revisar la ventana "Broker MQTT". Si dice que el puerto esta ocupado, correr como admin: Stop-Service mosquitto' }
}

# 5. Backend (y Vite si es modo desarrollo)
if (Puerto-Abierto 3000) { Escribir-Ok 'Backend ya estaba corriendo (puerto 3000)' }
else {
  if ($Dev) {
    Escribir-Info 'Arrancando backend + Vite (desarrollo)...'
    $comando = 'npm run dev:all'
  } else {
    Escribir-Info 'Compilando el frontend...'
    npm run build | Out-Null
    Escribir-Info 'Arrancando backend...'
    $comando = 'npm start'
  }
  Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle='Backend'; Set-Location '$raiz'; $comando"
  $listo = $false
  for ($i = 0; $i -lt 20 -and -not $listo; $i++) { Start-Sleep 1; $listo = Puerto-Abierto 3000 }
  if ($listo) { Escribir-Ok 'Backend corriendo (puerto 3000)' }
  else { Escribir-Mal 'El backend no arranco. Revisar la ventana "Backend".' }
}

# 6. ESP32 conectado
Escribir-Info 'Esperando datos del ESP32...'
$esp = $null
for ($i = 0; $i -lt 15 -and -not $esp; $i++) {
  Start-Sleep 2
  try {
    $estado = Invoke-RestMethod 'http://localhost:3000/api/estado' -TimeoutSec 3
    $esp = $estado.estados.'esp32-01'
  } catch { }
}
if ($esp -and $esp.conectado) { Escribir-Ok "ESP32 conectado (bomba: $(if ($esp.bomba) {'ON'} else {'OFF'}))" }
else { Escribir-Mal 'El ESP32 no se ha conectado. Revisar: USB del ESP32 conectado, WiFi de 2.4 GHz encendido, misma red que la computadora.' }

Write-Host "`nPanel: http://localhost:3000" -ForegroundColor Cyan
if ($Dev) { Write-Host 'Vite (desarrollo): http://localhost:5173' -ForegroundColor Cyan }
Write-Host "No cierres las ventanas 'Broker MQTT' y 'Backend'.`n" -ForegroundColor Cyan
