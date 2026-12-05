// Firmware del ESP32 para el monitor de bomba.
// - Lee temperatura (DS18B20), corriente y voltaje (INA219) cada segundo
// - Publica las lecturas por MQTT en bomba/esp32-01/telemetria
// - Recibe ordenes en bomba/esp32-01/comando: {"bomba": true, "corrida": "normal-1"}
// - Le avisa al Arduino (por GPIO26) si prender o apagar la bomba
// - Protecciones: apaga la bomba si no consume corriente, si se pierde el
//   broker mucho tiempo o si lleva demasiado tiempo prendida
// Tambien se puede probar por el monitor serial con "on" / "off".
#include <Arduino.h>
#include <algorithm>
#include <WiFi.h>
#include <WiFiMulti.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <time.h>

#include "secrets.h"

// ---------- Configuracion ----------
const char *DISPOSITIVO = "esp32-01";
const int PIN_DS18B20 = 4;
const int PIN_SDA = 21;
const int PIN_SCL = 22;
const int PIN_RELAY = 26;  // va al A0 del Arduino, el Arduino mueve el relay

const unsigned long INTERVALO_MS = 1000;          // una lectura por segundo
const float CORRIENTE_MIN = 0.06;                 // A, menos = algo anda mal
const int SEGUNDOS_SIN_CORRIENTE = 5;             // tolerancia antes de apagar
const unsigned long ARRANQUE_MS = 3000;           // no revisar al arrancar
const unsigned long SIN_BROKER_MS = 30000;        // apagar si se pierde el broker
const unsigned long TIEMPO_MAX_MS = 10UL * 60000; // maximo 10 min prendida

// Temas MQTT
String temaTelemetria = String("bomba/") + DISPOSITIVO + "/telemetria";
String temaEstado = String("bomba/") + DISPOSITIVO + "/estado";
String temaComando = String("bomba/") + DISPOSITIVO + "/comando";

// ---------- Objetos ----------
WiFiMulti wifiMulti;
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
OneWire oneWire(PIN_DS18B20);
DallasTemperature sensorTemp(&oneWire);

// ---------- Estado ----------
bool hayTemp = false;
DeviceAddress dirTemp;
float ultimaTemp = NAN;
bool bombaEncendida = false;
unsigned long inicioBomba = 0;
int segundosSinCorriente = 0;
String corrida = "sin-corrida";
unsigned long ultimaLectura = 0;
unsigned long ultimoIntentoMQTT = 0;
unsigned long ultimaConexionMQTT = 0;

// ---------- Bomba ----------
void publicarEstado(const char *motivo = nullptr) {
  JsonDocument doc;
  doc["conectado"] = true;
  doc["bomba"] = bombaEncendida;
  doc["corrida"] = corrida;
  if (motivo) doc["motivo"] = motivo;
  char buffer[200];
  serializeJson(doc, buffer);
  mqtt.publish(temaEstado.c_str(), buffer, true);
}

// HIGH = prender la bomba, LOW = apagarla
void ponerBomba(bool encender, const char *motivo = nullptr) {
  bombaEncendida = encender;
  digitalWrite(PIN_RELAY, encender ? HIGH : LOW);
  if (encender) inicioBomba = millis();
  segundosSinCorriente = 0;
  Serial.printf(">>> BOMBA %s %s\n", encender ? "ON" : "OFF", motivo ? motivo : "");
  if (mqtt.connected()) publicarEstado(motivo);
}

// ---------- Sensores ----------
// El ruido del motor tapa a veces la comunicacion con el DS18B20.
// Intentamos leer el resultado hasta 10 veces seguidas y si no, usamos el ultimo bueno.
float leerTemperatura() {
  if (!hayTemp) {
    hayTemp = sensorTemp.getAddress(dirTemp, 0);
    if (!hayTemp) return ultimaTemp;
  }
  for (int intento = 0; intento < 10; intento++) {
    float t = sensorTemp.getTempC(dirTemp);
    // Descartamos valores imposibles para agua: fuera de 0-80 C o un salto
    // de mas de 3 C en un segundo (el ruido a veces da lecturas falsas)
    bool enRango = t > 0.0 && t < 80.0 && t != 85.0;
    bool sinSalto = isnan(ultimaTemp) || fabs(t - ultimaTemp) < 3.0;
    if (enRango && sinSalto) {
      ultimaTemp = t;
      break;
    }
    delay(3);
  }
  sensorTemp.requestTemperatures();  // pide la siguiente medicion (no espera)
  return ultimaTemp;
}

// ---------- INA219 (lectura propia para detectar errores del I2C) ----------
// La libreria no avisa si la lectura falla y se quedaba con el ultimo valor.
// Aqui revisamos cada lectura y si el bus se traba lo destrabamos.
const uint8_t INA_DIR = 0x40;
const uint16_t INA_CONFIG = 0x399F;  // 32V, +-320mV, 12 bits, continuo
int fallasI2C = 0;

bool escribirINA(uint8_t reg, uint16_t valor) {
  Wire.beginTransmission(INA_DIR);
  Wire.write(reg);
  Wire.write(valor >> 8);
  Wire.write(valor & 0xFF);
  return Wire.endTransmission() == 0;
}

bool leerRegistroINA(uint8_t reg, int16_t &valor) {
  Wire.beginTransmission(INA_DIR);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(INA_DIR, (uint8_t)2) != 2) return false;
  valor = (int16_t)((Wire.read() << 8) | Wire.read());
  return true;
}

// Destraba el bus: 9 pulsos de reloj para que el INA219 suelte SDA
void destrabarI2C() {
  Serial.println("(I2C trabado, reiniciando el bus)");
  Wire.end();
  pinMode(PIN_SDA, INPUT_PULLUP);
  pinMode(PIN_SCL, OUTPUT_OPEN_DRAIN);
  for (int i = 0; i < 9; i++) {
    digitalWrite(PIN_SCL, LOW);
    delayMicroseconds(10);
    digitalWrite(PIN_SCL, HIGH);
    delayMicroseconds(10);
  }
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(50000);
  Wire.setTimeOut(20);
  escribirINA(0x00, INA_CONFIG);
}

// Corriente (A) y voltaje (V) de una sola lectura
bool lecturaINA(float &corriente, float &voltaje) {
  int16_t shunt;
  int16_t bus;
  if (!leerRegistroINA(0x01, shunt) || !leerRegistroINA(0x02, bus)) return false;
  corriente = shunt * 0.0001;            // 10 uV por bit / resistencia de 0.1 ohm
  voltaje = ((uint16_t)bus >> 3) * 0.004;  // 4 mV por bit
  return true;
}

// 7 lecturas del INA219, tiramos las imposibles y usamos la mediana
bool leerINA(float &corriente, float &voltaje) {
  // El ruido del motor a veces cambia la configuracion del INA219 y lo deja
  // en modo "apagado", donde repite la ultima medicion. La revisamos cada vez.
  int16_t config;
  if (leerRegistroINA(0x00, config) && (uint16_t)config != INA_CONFIG) {
    Serial.printf("(INA219 configuracion cambiada a 0x%04X, la corrijo)\n", (uint16_t)config);
    escribirINA(0x00, INA_CONFIG);
    delay(2);
  }
  float cs[7];
  float vs[7];
  int n = 0;
  for (int i = 0; i < 7; i++) {
    float c;
    float v;
    if (!lecturaINA(c, v)) {
      delay(5);
      continue;
    }
    if (c > -0.05 && c < 1.0 && v >= 0 && v < 6.0) {
      cs[n] = c;
      vs[n] = v;
      n++;
    }
    delay(5);
  }
  if (n == 0) {
    // Ninguna lectura sirvio: despues de 2 segundos asi destrabamos el bus
    if (++fallasI2C >= 2) {
      destrabarI2C();
      fallasI2C = 0;
    }
    return false;
  }
  fallasI2C = 0;
  std::sort(cs, cs + n);
  std::sort(vs, vs + n);
  corriente = max(cs[n / 2], 0.0f);
  voltaje = vs[n / 2];
  return true;
}

// Fecha en formato ISO (UTC) si ya tenemos la hora por internet
bool fechaISO(char *buffer, size_t largo) {
  time_t ahora = time(nullptr);
  if (ahora < 1700000000) return false;  // todavia no hay hora
  struct tm t;
  gmtime_r(&ahora, &t);
  strftime(buffer, largo, "%Y-%m-%dT%H:%M:%SZ", &t);
  return true;
}

// ---------- MQTT ----------
void alRecibir(char *topic, byte *payload, unsigned int largo) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, largo)) {
    Serial.println("Comando invalido (no es JSON)");
    return;
  }
  if (doc["corrida"].is<const char *>()) {
    corrida = doc["corrida"].as<String>();
    Serial.printf("Corrida: %s\n", corrida.c_str());
  }
  if (doc["bomba"].is<bool>()) {
    ponerBomba(doc["bomba"].as<bool>(), "comando");
  } else {
    publicarEstado();
  }
}

void conectarMQTT() {
  if (mqtt.connected() || WiFi.status() != WL_CONNECTED) return;
  if (millis() - ultimoIntentoMQTT < 3000) return;  // no saturar
  ultimoIntentoMQTT = millis();

  Serial.printf("Conectando al broker %s:%d ...\n", MQTT_HOST, MQTT_PORT);
  String clientId = String("esp32-bomba-") + String((uint32_t)ESP.getEfuseMac(), HEX);
  // Mensaje de "ultima voluntad": si el ESP32 se desconecta, el broker avisa
  if (mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS, temaEstado.c_str(), 1, true,
                   "{\"conectado\":false}")) {
    Serial.println("MQTT conectado");
    mqtt.subscribe(temaComando.c_str(), 1);
    publicarEstado();
  } else {
    Serial.printf("MQTT fallo, estado=%d\n", mqtt.state());
  }
}

void publicarTelemetria(float temperatura, float corriente, float voltaje) {
  JsonDocument doc;
  doc["dispositivo"] = DISPOSITIVO;
  doc["corrida"] = corrida;
  char fecha[25];
  if (fechaISO(fecha, sizeof(fecha))) doc["fecha"] = fecha;
  doc["bomba"] = bombaEncendida;
  JsonObject lecturas = doc["lecturas"].to<JsonObject>();
  lecturas["corriente"] = round(corriente * 1000) / 1000.0;
  lecturas["temperatura"] = round(temperatura * 100) / 100.0;
  lecturas["voltaje"] = round(voltaje * 100) / 100.0;
  JsonObject unidades = doc["unidades"].to<JsonObject>();
  unidades["corriente"] = "A";
  unidades["temperatura"] = "°C";
  unidades["voltaje"] = "V";

  char buffer[350];
  serializeJson(doc, buffer);
  mqtt.publish(temaTelemetria.c_str(), buffer);
}

// ---------- Protecciones ----------
void revisarProtecciones(float corriente) {
  if (!bombaEncendida) return;

  // Sin corriente: bomba en seco, cable suelto o relay que no cerro
  if (millis() - inicioBomba > ARRANQUE_MS) {
    segundosSinCorriente = corriente < CORRIENTE_MIN ? segundosSinCorriente + 1 : 0;
    if (segundosSinCorriente >= SEGUNDOS_SIN_CORRIENTE) {
      ponerBomba(false, "proteccion: corriente baja");
      return;
    }
  }
  if (millis() - inicioBomba > TIEMPO_MAX_MS) {
    ponerBomba(false, "proteccion: tiempo maximo");
    return;
  }
  if (!mqtt.connected() && millis() - ultimaConexionMQTT > SIN_BROKER_MS) {
    ponerBomba(false, "proteccion: sin broker");
  }
}

// ---------- Programa principal ----------
void setup() {
  // Lo primero: bomba apagada
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);

  Serial.begin(115200);
  delay(500);
  Serial.println("=== Monitor de bomba ===");

  sensorTemp.begin();
  sensorTemp.setWaitForConversion(false);
  sensorTemp.requestTemperatures();
  Serial.printf("DS18B20 encontrados: %d\n", sensorTemp.getDeviceCount());

  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(50000);  // I2C mas lento = aguanta mejor el ruido del motor
  Wire.setTimeOut(20);   // si el bus se traba, no esperar mucho
  int16_t cfgInicial = 0;
  if (leerRegistroINA(0x00, cfgInicial)) Serial.printf("INA219 configuracion al arrancar: 0x%04X\n", (uint16_t)cfgInicial);
  bool hayINA = escribirINA(0x00, INA_CONFIG);
  Serial.println(hayINA ? "INA219 OK" : "INA219 NO encontrado");

  WiFi.mode(WIFI_STA);
  wifiMulti.addAP(WIFI1_SSID, WIFI1_PASS);
  wifiMulti.addAP(WIFI2_SSID, WIFI2_PASS);

  // Hora por internet para la marca de tiempo (UTC)
  configTime(0, 0, "pool.ntp.org", "time.google.com");

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(alRecibir);
  mqtt.setBufferSize(512);
}

void loop() {
  // WiFi (WiFiMulti se reconecta solo)
  static bool wifiAntes = false;
  bool wifiAhora = wifiMulti.run(1000) == WL_CONNECTED;
  if (wifiAhora != wifiAntes) {
    wifiAntes = wifiAhora;
    if (wifiAhora) {
      Serial.printf("WiFi conectado a %s, IP %s\n", WiFi.SSID().c_str(),
                    WiFi.localIP().toString().c_str());
    } else {
      Serial.println("WiFi desconectado");
    }
  }

  conectarMQTT();
  if (mqtt.connected()) {
    mqtt.loop();
    ultimaConexionMQTT = millis();
  }

  // Comandos por el monitor serial (para pruebas)
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "on") ponerBomba(true, "serial");
    if (cmd == "off") ponerBomba(false, "serial");
  }

  if (millis() - ultimaLectura < INTERVALO_MS) return;
  ultimaLectura = millis();

  float temperatura = leerTemperatura();
  float corriente = 0;
  float voltaje = 0;
  bool inaOk = leerINA(corriente, voltaje);

  // Si la lectura fallo no la usamos (ni para protecciones ni se publica):
  // es mejor perder un segundo que mandar un dato falso
  if (inaOk) revisarProtecciones(corriente);

  Serial.printf("bomba=%s  temp=%.2f C  corriente=%.3f A  voltaje=%.2f V  mqtt=%s%s\n",
                bombaEncendida ? "ON " : "OFF", temperatura, corriente, voltaje,
                mqtt.connected() ? "si" : "no", inaOk ? "" : "  (INA sin lectura)");

  // Solo publicamos lecturas completas y con temperatura valida
  if (mqtt.connected() && inaOk && !isnan(temperatura)) {
    publicarTelemetria(temperatura, corriente, voltaje);
  }
}
