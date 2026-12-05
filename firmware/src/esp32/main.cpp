// Prueba con la bomba: lee temperatura, corriente y voltaje cada segundo.
// La bomba arranca APAGADA. Se controla por el monitor serial:
//   "on"  -> prende la bomba (se apaga sola a los 15 s)
//   "off" -> la apaga
#include <Arduino.h>
#include <algorithm>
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
float ultimaTemp = NAN;  // ultimo valor bueno del DS18B20
DeviceAddress dirTemp;   // direccion del sensor (se busca una vez)
bool hayTemp = false;

/*
 * El ruido del motor a veces tapa la comunicacion con el DS18B20 (-127).
 * El sensor mide solo; lo que falla es la "platica" de 1 cable.
 * Por eso: pedimos la medicion sin esperar, y al siguiente ciclo
 * intentamos leer el resultado hasta 10 veces seguidas (son milisegundos)
 * para agarrar un momento sin ruido. Si no se puede, usamos el ultimo bueno.
 */
float leerTemperatura() {
  if (!hayTemp) {
    hayTemp = sensorTemp.getAddress(dirTemp, 0);
    if (!hayTemp) return ultimaTemp;
  }
  bool ok = false;
  for (int intento = 0; intento < 10 && !ok; intento++) {
    float t = sensorTemp.getTempC(dirTemp);
    if (t != DEVICE_DISCONNECTED_C && t != 85.0) {
      ultimaTemp = t;
      ok = true;
    } else {
      delay(3);
    }
  }
  if (!ok) Serial.println("(temp: sin respuesta, uso la ultima buena)");
  sensorTemp.requestTemperatures();  // pide la siguiente medicion (no espera)
  return ultimaTemp;
}

// Toma 7 lecturas del INA219, descarta las imposibles (ruido del motor)
// y regresa la mediana. Asi un pico falso no llega al backend.
bool leerINA(float &corriente, float &voltaje) {
  float cs[7];
  float vs[7];
  int n = 0;
  for (int i = 0; i < 7; i++) {
    float c = ina219.getCurrent_mA() / 1000.0;  // en A
    float v = ina219.getBusVoltage_V();
    if (c > -0.05 && c < 1.0 && v >= 0 && v < 6.0) {
      cs[n] = c;
      vs[n] = v;
      n++;
    }
    delay(5);
  }
  if (n == 0) return false;
  std::sort(cs, cs + n);
  std::sort(vs, vs + n);
  corriente = cs[n / 2];
  voltaje = vs[n / 2];
  return true;
}

void setup() {
  // Lo primero: bomba apagada
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);

  Serial.begin(115200);
  delay(500);
  Serial.println("=== Prueba con bomba (escribe on / off) ===");

  sensorTemp.begin();
  Serial.printf("DS18B20 encontrados: %d\n", sensorTemp.getDeviceCount());
  sensorTemp.setWaitForConversion(false);  // no bloquear el loop
  sensorTemp.requestTemperatures();

  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(50000);  // I2C mas lento = aguanta mejor el ruido del motor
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

  float temperatura = leerTemperatura();

  float corriente = 0;
  float voltaje = 0;
  if (hayINA && !leerINA(corriente, voltaje)) {
    Serial.println("(INA219: todas las lecturas con ruido)");
  }

  Serial.printf("bomba=%s  temp=%.2f C  corriente=%.3f A  voltaje=%.2f V\n",
                bombaEncendida ? "ON " : "OFF", temperatura, corriente, voltaje);
  delay(1000);
}
