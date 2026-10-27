#include <DHT.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define DHT_PIN 15
#define DHT_TYPE DHT22
#define PIR_PIN 27
#define RELAY_PIN 26
#define LED_PIN 25
#define OLED_SDA 21
#define OLED_SCL 22
#define TEMP_THRESHOLD 28.0f

DHT dht(DHT_PIN, DHT_TYPE);
Adafruit_SSD1306 display(128, 64, &Wire, -1);
bool displayReady = false;
unsigned long lastReadAt = 0;
bool relayOn = false;

void updateDisplay(float temperature, float humidity, bool motion) {
  if (!displayReady) {
    return;
  }

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("IOT AUTO DEMO");
  display.drawLine(0, 11, 128, 11, SSD1306_WHITE);
  display.setCursor(0, 17);
  display.printf("Temp: %.1f C  Hum: %.0f%%", temperature, humidity);
  display.setCursor(0, 31);
  display.printf("Motion: %s", motion ? "YES" : "NO");
  display.setCursor(0, 45);
  display.printf("Rule: T>%.0f OR motion", TEMP_THRESHOLD);
  display.setCursor(0, 56);
  display.printf("Relay: %s", relayOn ? "ON" : "OFF");
  display.display();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIR_PIN, INPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(LED_PIN, LOW);

  Wire.begin(OLED_SDA, OLED_SCL);
  displayReady = display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  if (!displayReady) {
    Serial.println("[OLED] Display not found; continuing without display");
  }

  dht.begin();
  Serial.println("[DEMO] Ready. Rule: temperature > 28 C OR motion => relay and LED ON.");
}

void loop() {
  if (millis() - lastReadAt < 2000) {
    delay(10);
    return;
  }
  lastReadAt = millis();

  const float temperature = dht.readTemperature();
  const float humidity = dht.readHumidity();
  if (isnan(temperature) || isnan(humidity)) {
    Serial.println("[DHT22] Read failed; keeping the previous actuator state.");
    return;
  }

  const bool motion = digitalRead(PIR_PIN) == HIGH;
  relayOn = temperature > TEMP_THRESHOLD || motion;
  digitalWrite(RELAY_PIN, relayOn ? HIGH : LOW);
  digitalWrite(LED_PIN, relayOn ? HIGH : LOW);

  Serial.printf(
    "[SENSOR] temperature=%.1f C humidity=%.1f %% motion=%s => relay=%s\n",
    temperature,
    humidity,
    motion ? "yes" : "no",
    relayOn ? "ON" : "OFF"
  );
  updateDisplay(temperature, humidity, motion);
}
