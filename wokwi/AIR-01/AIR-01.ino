/*
 * AIR-01 – ESP32 Air Quality Monitor
 * Sensors: MQ-2 (Smoke/Gas – Analog), DHT22 (Temp/Humidity)
 * Alert LED: GPIO2 (bật khi smoke > 50 ppm)
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include <NTPClient.h>
#include <WiFiUdp.h>

const char* WIFI_SSID   = "Wokwi-GUEST";
const char* WIFI_PASS   = "";
const char* MQTT_HOST   = "bdddc210.ala.asia-southeast1.emqxsl.com";
const int   MQTT_PORT   = 8883;
const char* MQTT_USER   = "cvquyet0103";
const char* MQTT_PASS   = "123456";
const char* DEVICE_CODE = "AIR-01";
const char* TOPIC_ROOT  = "iot-monitor";

#define MQ2_APIN  34   // Analog output của MQ2
#define MQ2_DPIN  35   // Digital output (threshold)
#define DHT_PIN   4
#define DHT_TYPE  DHT22
#define LED_PIN   2

#define PUBLISH_INTERVAL_MS 240000UL  // 4 phút

DHT dht(DHT_PIN, DHT_TYPE);
WiFiClientSecure wifiClient;
WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 7 * 3600); // UTC+7
PubSubClient mqtt(wifiClient);
unsigned long lastPub = 0;
unsigned long ntpLastSync = 0;
bool ntpSynced = false;

// Chuyển đổi giá trị ADC (0-4095) sang ppm tương đối
// MQ-2 range: 200–10000 ppm LPG; dùng công thức đơn giản cho mô phỏng
float adcToPpm(int raw) {
  return map(raw, 0, 4095, 0, 1000);
}

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println("\n[WiFi] OK");
}

void connectMQTT() {
  wifiClient.setInsecure();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  String cid = String("wokwi-") + DEVICE_CODE;
  while (!mqtt.connected()) {
    if (mqtt.connect(cid.c_str(), MQTT_USER, MQTT_PASS)) {
      Serial.println("[MQTT] Connected");
      String statusTopic = String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/status";
      mqtt.publish(statusTopic.c_str(), "{\"isOnline\":true}", true);
    } else { delay(3000); }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  dht.begin();
  delay(2000);
  connectWiFi();
  timeClient.begin();
  connectMQTT();
}

void loop() {
  if (!mqtt.connected()) connectMQTT();
  mqtt.loop();

  // Update NTP time mỗi phút
  timeClient.update();
  if (timeClient.isTimeSet()) {
    ntpLastSync = millis();
    ntpSynced = true;
  }

  if (millis() - lastPub >= PUBLISH_INTERVAL_MS) {
    lastPub = millis();

    int   rawSmoke  = analogRead(MQ2_APIN);
    float smokePpm  = adcToPpm(rawSmoke);
    float gasPpm    = smokePpm * 0.7f; // MQ-2 đo lẫn nhiều gas
    float temp      = dht.readTemperature();
    float hum       = dht.readHumidity();

    // Bật LED cảnh báo nếu smoke > 50 ppm
    digitalWrite(LED_PIN, smokePpm > 50 ? HIGH : LOW);

    StaticJsonDocument<256> doc;
    doc["deviceCode"] = DEVICE_CODE;
    // Lấy UTC timestamp từ NTP
    unsigned long epochTime = timeClient.getEpochTime();
    if (epochTime < 1000000000UL) {
      epochTime = (millis() / 1000) + 1609459200UL;
    }
    doc["timestamp"]  = (epochTime - (7 * 3600)) * 1000UL;
    doc["smoke"]      = round(smokePpm * 10.0) / 10.0;
    doc["gas"]        = round(gasPpm   * 10.0) / 10.0;
    if (!isnan(temp)) doc["temperature"] = round(temp * 10.0) / 10.0;
    if (!isnan(hum))  doc["humidity"]    = round(hum  * 10.0) / 10.0;

    char payload[256];
    serializeJson(doc, payload);

    String topic = String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/telemetry";
    mqtt.publish(topic.c_str(), payload);
    Serial.printf("[PUB] smoke=%.1f gas=%.1f temp=%.1f\n", smokePpm, gasPpm, temp);
  }
}
