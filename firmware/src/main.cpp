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
  delay(1000);
}
