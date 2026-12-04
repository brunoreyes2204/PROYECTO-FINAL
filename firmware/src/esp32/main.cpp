// Prueba de sensores: lee la temperatura y la corriente/voltaje
// y las imprime por el monitor serial cada segundo.
#include <Arduino.h>
#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Adafruit_INA219.h>

// Pines del ESP32
const int PIN_DS18B20 = 4;
const int PIN_SDA = 21;
const int PIN_SCL = 22;
const int PIN_RELAY = 26;

// Prueba del relay: cambia el pin cada 3 segundos (sin bomba conectada)
const bool PRUEBA_RELAY = true;
int contador = 0;
bool relayEncendido = false;

// GPIO26 va al pin D2 del Arduino, y el Arduino mueve el relay con 5V.
// HIGH = prender la bomba, LOW = apagarla.
void ponerRelay(bool encender) {
  relayEncendido = encender;
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, encender ? HIGH : LOW);
}

OneWire oneWire(PIN_DS18B20);
DallasTemperature sensorTemp(&oneWire);
Adafruit_INA219 ina219;
bool hayINA = false;

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("=== Prueba de sensores ===");

  // Sensor de temperatura
  sensorTemp.begin();
  Serial.printf("DS18B20 encontrados: %d\n", sensorTemp.getDeviceCount());

  // Sensor de corriente
  Wire.begin(PIN_SDA, PIN_SCL);
  hayINA = ina219.begin();
  Serial.println(hayINA ? "INA219 OK" : "INA219 NO encontrado (revisar SDA/SCL/VCC)");

  if (PRUEBA_RELAY) {
    ponerRelay(false);
  }
}

void loop() {
  sensorTemp.requestTemperatures();
  float temperatura = sensorTemp.getTempCByIndex(0);

  float corriente = 0;
  float voltaje = 0;
  if (hayINA) {
    corriente = ina219.getCurrent_mA() / 1000.0;  // en A
    voltaje = ina219.getBusVoltage_V();
  }

  Serial.printf("temp=%.2f C  corriente=%.3f A  voltaje=%.2f V\n", temperatura, corriente, voltaje);

  if (PRUEBA_RELAY) {
    contador++;
    if (contador % 3 == 0) {
      ponerRelay(!relayEncendido);
      Serial.printf(">>> RELAY %s\n", relayEncendido ? "ON (GPIO26 HIGH)" : "OFF (GPIO26 LOW)");
    }
  }
  delay(1000);
}
