// Copiar este archivo como secrets.h y poner los datos reales.
// secrets.h NO se sube a git.
#pragma once

// Red principal (debe ser de 2.4 GHz y la misma red que la computadora)
#define WIFI1_SSID "mi-red-2.4G"
#define WIFI1_PASS "clave"

// Red de respaldo (por ejemplo el hotspot del celular)
#define WIFI2_SSID "mi-hotspot"
#define WIFI2_PASS "clave"

// Broker MQTT: IP de la computadora donde corre Mosquitto
#define MQTT_HOST "192.168.1.100"
#define MQTT_PORT 1883
#define MQTT_USER "esp32"
#define MQTT_PASS "clave"
