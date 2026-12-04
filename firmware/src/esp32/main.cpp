// Prueba con la bomba: lee temperatura, corriente y voltaje cada segundo.
// La bomba arranca APAGADA. Se controla por el monitor serial:
//   "on"  -> prende la bomba (se apaga sola a los 15 s)
//   "off" -> la apaga
#include <Arduino.h>
#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Adafruit_INA219.h>

// Pines del ESP32
const int PIN_DS18B20 = 4;
const int PIN_SDA = 21;
const int PIN_SCL = 22;
const int PIN_RELAY = 26;  // va al A0 del Arduino, el Arduino mueve el relay

const unsigned long TIEMPO_MAX_MS = 15000;  // por seguridad en las pruebas

bool bombaEncendida = false;
unsigned long inicioBomba = 0;

// HIGH = prender la bomba, LOW = apagarla
void ponerBomba(bool encender) {
  bombaEncendida = encender;
  digitalWrite(PIN_RELAY, encender ? HIGH : LOW);
  if (encender) inicioBomba = millis();
  Serial.println(encender ? ">>> BOMBA ON" : ">>> BOMBA OFF");
}

OneWire oneWire(PIN_DS18B20);
DallasTemperature sensorTemp(&oneWire);
Adafruit_INA219 ina219;
bool hayINA = false;

void setup() {
  // Lo primero: bomba apagada
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);

  Serial.begin(115200);
  delay(500);
  Serial.println("=== Prueba con bomba (escribe on / off) ===");

  sensorTemp.begin();
  Serial.printf("DS18B20 encontrados: %d\n", sensorTemp.getDeviceCount());

  Wire.begin(PIN_SDA, PIN_SCL);
  hayINA = ina219.begin();
  Serial.println(hayINA ? "INA219 OK" : "INA219 NO encontrado (revisar SDA/SCL/VCC)");
}

void loop() {
  // Comandos por el monitor serial
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "on") ponerBomba(true);
    if (cmd == "off") ponerBomba(false);
  }

  // Apagado automatico
  if (bombaEncendida && millis() - inicioBomba > TIEMPO_MAX_MS) {
    Serial.println("Tiempo maximo de prueba, apagando");
    ponerBomba(false);
  }

  sensorTemp.requestTemperatures();
  float temperatura = sensorTemp.getTempCByIndex(0);

  float corriente = 0;
  float voltaje = 0;
  if (hayINA) {
    corriente = ina219.getCurrent_mA() / 1000.0;  // en A
    voltaje = ina219.getBusVoltage_V();
  }

  Serial.printf("bomba=%s  temp=%.2f C  corriente=%.3f A  voltaje=%.2f V\n",
                bombaEncendida ? "ON " : "OFF", temperatura, corriente, voltaje);
  delay(1000);
}
