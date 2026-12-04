// Arduino: recibe la orden del ESP32 y mueve el relay con 5V.
// El relay se activa con LOW y necesita 5V para apagarse,
// por eso el ESP32 (3.3V) no lo podia controlar directo.
#include <Arduino.h>

const int PIN_ORDEN = A0;  // viene del GPIO26 del ESP32 (3.3V = prender)
const int PIN_RELAY = 7;   // va al IN del relay

// Leemos la orden como analogica: mas de 1.5V cuenta como "prender".
// Asi no dependemos de que los 3.3V del ESP32 pasen el umbral digital (3V).
const int UMBRAL = 307;  // 1.5V en la escala de 0 a 1023

bool encendido = false;
unsigned long ultimoReporte = 0;

void setup() {
  Serial.begin(115200);
  // Primero dejamos el relay apagado (HIGH) y luego lo ponemos como salida
  digitalWrite(PIN_RELAY, HIGH);
  pinMode(PIN_RELAY, OUTPUT);
  Serial.println("Arduino listo: relay apagado");
}

void loop() {
  int lectura = analogRead(PIN_ORDEN);
  bool orden = lectura > UMBRAL;

  if (orden != encendido) {
    encendido = orden;
    digitalWrite(PIN_RELAY, encendido ? LOW : HIGH);
    Serial.println(encendido ? "Bomba ON" : "Bomba OFF");
  }

  // Cada segundo mostramos el voltaje que llega del ESP32 (para revisar)
  if (millis() - ultimoReporte > 1000) {
    ultimoReporte = millis();
    Serial.print("orden A0 = ");
    Serial.print(lectura * 5.0 / 1023.0);
    Serial.println(" V");
  }
  delay(20);
}
