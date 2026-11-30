/*
 * MULTI-01 – ESP32 Living Room Sensor Node
 * Sensors: DHT22 (Temperature + Humidity), PIR (Motion)
 * MQTT Broker: EMQX Cloud (TLS)
 *
 * Compile với Arduino IDE hoặc PlatformIO, sau đó
 * copy file .bin và .elf vào thư mục build/ cạnh file này.
 * Mở diagram.json bằng Wokwi VS Code Extension để chạy mô phỏng.
 *
 * Board: esp32 by Espressif Systems
 * Libraries: PubSubClient, DHT sensor library, ArduinoJson
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include <NTPClient.h>
#include <WiFiUdp.h>

// Token danh tính nạp sẵn tại nhà máy cho thiết bị này (file tự sinh, không commit).
#include "device_secrets.h"

// ── WiFi (Wokwi dùng "Wokwi-GUEST" để mô phỏng không cần password) ──
const char* WIFI_SSID     = "Wokwi-GUEST";
const char* WIFI_PASSWORD = "";

// ── MQTT Broker EMQX Cloud ──
const char* MQTT_HOST     = "w107cc9d.ala.asia-southeast1.emqxsl.com";
const int   MQTT_PORT     = 8883;
const char* MQTT_USER     = "cvquyet0103";
const char* MQTT_PASS     = "123456";
const char* DEVICE_CODE   = "MULTI-01";
const char* TOPIC_ROOT    = "iot-monitor";

// ── Pin definitions ──
#define DHT_PIN   21
#define DHT_TYPE  DHT22
#define PIR_PIN   19

// ── Intervals ──
#define PUBLISH_INTERVAL_MS 10000UL  // 10 giây (test nhanh)

DHT dht(DHT_PIN, DHT_TYPE);
WiFiClientSecure wifiClient;
WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 7 * 3600); // UTC+7
PubSubClient mqttClient(wifiClient);

unsigned long lastPublish = 0;
unsigned long ntpLastSync = 0;
bool ntpSynced = false;

// Token danh tính nạp sẵn tại nhà máy: chỉ cần cấp nguồn là chạy.
String deviceToken = DEVICE_AUTH_TOKEN;

// ── Helpers ──
String telemetryTopic() {
  return String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/telemetry";
}

String statusTopic() {
  return String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/status";
}

void connectWiFi() {
  Serial.print("[WiFi] Connecting to ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println("\n[WiFi] Connected: " + WiFi.localIP().toString());
}

void connectMQTT() {
  wifiClient.setInsecure(); // Wokwi: bỏ qua TLS cert verify khi mô phỏng
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setKeepAlive(60);

  String clientId = String("wokwi-") + DEVICE_CODE;
  Serial.print("[MQTT] Connecting...");
  while (!mqttClient.connected()) {
    if (mqttClient.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)) {
      Serial.println(" connected");
      // Publish trạng thái online
      String statusPayload = String("{\"status\":\"online\",\"deviceType\":\"sensor_node\",\"deviceCode\":\"MULTI-01\",\"token\":\"")
        + deviceToken + "\"}";
      if (!mqttClient.publish(statusTopic().c_str(), statusPayload.c_str(), false)) {
        Serial.printf("[MQTT] Status publish failed, state=%d\n", mqttClient.state());
      }
    } else {
      Serial.printf(" failed rc=%d, retry in 5s\n", mqttClient.state());
      delay(5000);
    }
  }
}

void publishTelemetry() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  int   motion = digitalRead(PIR_PIN);

  if (isnan(temp) || isnan(hum)) {
    Serial.println("[DHT] Read error");
    return;
  }

  StaticJsonDocument<384> doc;
  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  // Lấy UTC timestamp từ NTP (đã cộng offset UTC+7, nên trừ đi để được UTC)
  unsigned long epochTime = timeClient.getEpochTime();
  if (epochTime < 1000000000UL) {
    // NTP chưa sync, dùng millis() + lastSync làm thời gian tương đối
    epochTime = (millis() / 1000) + 1609459200UL; // Baseline: 2021-01-01
  }
  doc["timestamp"]  = (epochTime - (7 * 3600)) * 1000UL;
  doc["temperature"] = round(temp * 10.0) / 10.0;
  doc["humidity"]    = round(hum  * 10.0) / 10.0;
  doc["motion"]      = motion;

  char payload[384];
  serializeJson(doc, payload);

  if (mqttClient.publish(telemetryTopic().c_str(), payload)) {
    Serial.printf("[MQTT] Published: temp=%.1f°C hum=%.1f%% motion=%d\n",
                  temp, hum, motion);
  } else {
    Serial.printf("[MQTT] Telemetry publish failed, state=%d\n", mqttClient.state());
  }
}

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n== MULTI-01 Sensor Node ==");

  pinMode(PIR_PIN, INPUT);
  dht.begin();
  delay(2000); // DHT22 cần 2s warm-up

  connectWiFi();
  timeClient.begin();
  connectMQTT();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (!mqttClient.connected())        connectMQTT();
  mqttClient.loop();

  // Update NTP time mỗi phút
  timeClient.update();
  if (timeClient.isTimeSet()) {
    ntpLastSync = millis();
    ntpSynced = true;
  }

  if (millis() - lastPublish >= PUBLISH_INTERVAL_MS) {
    lastPublish = millis();
    publishTelemetry();
  }
}
