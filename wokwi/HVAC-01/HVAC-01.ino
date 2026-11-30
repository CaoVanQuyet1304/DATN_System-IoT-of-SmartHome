/*
 * HVAC-01 – ESP32 Smart AC Controller (Hybrid Device)
 * - Sensor:   DHT22 → gửi temperature + humidity qua MQTT
 * - Actuator: Relay (GPIO12) → nhận lệnh on/off/target_temp từ server
 * - Display:  OLED SSD1306 → hiển thị trạng thái hiện tại
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <NTPClient.h>
#include <WiFiUdp.h>
#include <stdint.h>

// Token danh tính nạp sẵn tại nhà máy cho thiết bị này (file tự sinh, không commit).
#include "device_secrets.h"

const char* WIFI_SSID   = "Wokwi-GUEST";
const char* WIFI_PASS   = "";
const char* MQTT_HOST   = "w107cc9d.ala.asia-southeast1.emqxsl.com";
const int   MQTT_PORT   = 8883;
const char* MQTT_USER   = "cvquyet0103";
const char* MQTT_PASS   = "123456";
const char* DEVICE_CODE = "HVAC-01";
const char* TOPIC_ROOT  = "iot-monitor";

#define DHT_PIN   21
#define DHT_TYPE  DHT22
#define RELAY_PIN 12
#define LED_PIN   2
#define SDA_PIN   22
#define SCL_PIN   23
#define OLED_ADDR 0x3C

#define PUBLISH_INTERVAL_MS 5000UL  // 5 giây để kiểm tra nhanh trong demo
#define STATUS_INTERVAL_MS 20000UL

DHT dht(DHT_PIN, DHT_TYPE);
Adafruit_SSD1306 display(128, 64, &Wire, -1);
WiFiClientSecure wifiClient;
WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 0);
PubSubClient mqtt(wifiClient);
unsigned long lastPub = 0;
unsigned long lastStatusPub = 0;
unsigned long ntpLastSync = 0;
bool ntpSynced = false;
bool mqttWasConnected = false;

// Token danh tính nạp sẵn tại nhà máy: chỉ cần cấp nguồn là chạy.
String deviceToken = DEVICE_AUTH_TOKEN;

// Trạng thái điều khiển
struct AcState {
  bool   isOn       = true;
  float  targetTemp = 24.0f;
  String mode       = "cool";
  int    fanSpeed   = 2;
} acState;

String telemetryTopic() { return String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/telemetry"; }
String statusTopic()    { return String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/status";    }
String commandTopic()   { return String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/commands";  }
String ackTopic()       { return String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/acks";      }

void updateOLED(float temp, float hum) {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);

  display.setCursor(0, 0);
  display.println("HVAC-01 Smart AC");
  display.drawLine(0, 10, 128, 10, SSD1306_WHITE);

  display.setCursor(0, 14);
  display.printf("Room: %.1f C  %.0f%%", temp, hum);

  display.setCursor(0, 28);
  display.printf("Target: %.0f C", acState.targetTemp);

  display.setCursor(0, 42);
  display.printf("Mode: %s  Fan:%d", acState.mode.c_str(), acState.fanSpeed);

  display.setCursor(0, 56);
  display.printf("Status: %s", acState.isOn ? "ON" : "OFF");

  display.display();
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String topicStr(topic);
  if (!topicStr.endsWith("/commands")) return;

  StaticJsonDocument<256> doc;
  if (deserializeJson(doc, payload, length) != DeserializationError::Ok) return;

  String action = doc["action"] | "";
  String cmdId = doc["commandId"].as<String>();
  if (cmdId.length() == 0) cmdId = doc["command_id"].as<String>();
  JsonObject commandPayload = doc["payload"].as<JsonObject>();
  bool handled = false;

  if (action == "turn_on" || action == "turn_off") {
    acState.isOn = action == "turn_on";
    handled = true;
  } else if (action == "setOutput" && commandPayload["channel"] == 1) {
    String outputState = commandPayload["state"] | "";
    if (outputState == "ON" || outputState == "OFF") {
      acState.isOn = outputState == "ON";
      handled = true;
    }
  } else if (action == "setPWM" && commandPayload["channel"] == 1 && commandPayload.containsKey("value")) {
    int value = commandPayload["value"].as<int>();
    handled = value >= 0 && value <= 100;
    if (handled) acState.fanSpeed = constrain((value * 3 + 50) / 100, 0, 3);
  } else if (action == "set_temperature" && commandPayload.containsKey("target_temp")) {
    acState.targetTemp = commandPayload["target_temp"].as<float>();
    handled = true;
  } else if (action == "setMode" || action == "set_mode") {
    acState.mode = commandPayload["mode"] | acState.mode;
    handled = true;
  } else if (action == "set_fan_speed") {
    acState.fanSpeed = constrain(commandPayload["fan_speed"] | acState.fanSpeed, 0, 3);
    handled = true;
  }

  digitalWrite(RELAY_PIN, acState.isOn ? HIGH : LOW);
  digitalWrite(LED_PIN, acState.isOn ? HIGH : LOW);

  Serial.printf("[CMD] action=%s targetTemp=%.1f mode=%s fan=%d\n",
    action.c_str(), acState.targetTemp, acState.mode.c_str(), acState.fanSpeed);

  // Gửi ACK về server
  if (cmdId.length() > 0) {
    StaticJsonDocument<256> ack;
    ack["commandId"] = cmdId;
    ack["status"]    = handled ? "acked" : "failed";
    ack["deviceCode"]= DEVICE_CODE;
    ack["token"]     = deviceToken;
    if (!handled) ack["error"] = "Unsupported action or invalid payload";
    char buf[256]; serializeJson(ack, buf);
    String destination = doc["ackTopic"].as<String>();
    if (destination.length() == 0) destination = ackTopic();
    if (!mqtt.publish(destination.c_str(), buf)) {
      Serial.printf("[MQTT] ACK publish failed, state=%d\n", mqtt.state());
    }
  }
}

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println("\n[WiFi] Connected");
}

void connectMQTT() {
  wifiClient.setInsecure();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(60);
  mqtt.setSocketTimeout(15);
  String cid = String("hvac-") + DEVICE_CODE;
  String willMessage = String("{\"status\":\"offline\",\"deviceType\":\"hybrid\",\"deviceCode\":\"HVAC-01\",\"token\":\"")
    + deviceToken + "\"}";
  while (!mqtt.connected()) {
    String status = statusTopic();
    if (mqtt.connect(cid.c_str(), MQTT_USER, MQTT_PASS, status.c_str(), 1, false, willMessage.c_str())) {
      Serial.println("[MQTT] Connected");
      mqttWasConnected = true;
      lastStatusPub = 0;
      if (!mqtt.subscribe(commandTopic().c_str())) {
        Serial.printf("[MQTT] Command subscribe failed, state=%d\n", mqtt.state());
      }
      StaticJsonDocument<512> statusDoc;
      statusDoc["status"] = "online";
      statusDoc["deviceType"] = "hybrid";
      statusDoc["deviceCode"] = DEVICE_CODE;
      statusDoc["token"] = deviceToken;
      JsonObject components = statusDoc.createNestedObject("components");
      JsonArray controls = components.createNestedArray("controls");
      JsonObject fanControl = controls.createNestedObject();
      fanControl["type"] = "fan";
      fanControl["actuatorCount"] = 1;
      fanControl["pwmCount"] = 1;
      JsonArray actuators = components.createNestedArray("actuators");
      JsonObject relay = actuators.createNestedObject();
      relay["channel"] = 1;
      relay["label"] = "AC relay";
      relay["state"] = "ON";
      JsonArray pwmChannels = components.createNestedArray("pwmChannels");
      JsonObject pwm = pwmChannels.createNestedObject();
      pwm["channel"] = 1;
      pwm["label"] = "Fan speed";
      pwm["value"] = 2;
      char statusPayload[512];
      serializeJson(statusDoc, statusPayload, sizeof(statusPayload));
      if (!mqtt.publish(statusTopic().c_str(), statusPayload, false)) {
        Serial.printf("[MQTT] Status publish failed, state=%d\n", mqtt.state());
      } else {
        lastStatusPub = millis();
      }
    } else {
      Serial.printf("[MQTT] Connect failed rc=%d; retry in 3s\n", mqtt.state());
      delay(3000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  WiFi.setAutoReconnect(true);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, acState.isOn ? HIGH : LOW);
  digitalWrite(LED_PIN,   acState.isOn ? HIGH : LOW);

  Wire.begin(SDA_PIN, SCL_PIN);
  if (display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    display.clearDisplay();
    display.display();
  }

  dht.begin();
  delay(2000);
  connectWiFi();
  timeClient.begin();
  connectMQTT();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }
  if (!mqtt.connected()) {
    if (mqttWasConnected) {
      Serial.printf("[MQTT] Disconnected state=%d\n", mqtt.state());
      mqttWasConnected = false;
    }
    connectMQTT();
  }
  mqtt.loop();

  if (millis() - lastStatusPub >= STATUS_INTERVAL_MS) {
    StaticJsonDocument<192> statusDoc;
    statusDoc["status"] = "online";
    statusDoc["deviceType"] = "hybrid";
    statusDoc["deviceCode"] = DEVICE_CODE;
    statusDoc["token"] = deviceToken;
    char statusPayload[192];
    serializeJson(statusDoc, statusPayload, sizeof(statusPayload));
    if (mqtt.publish(statusTopic().c_str(), statusPayload, false)) {
      lastStatusPub = millis();
      Serial.println("[MQTT] Online heartbeat published");
    } else {
      Serial.printf("[MQTT] Status heartbeat failed, state=%d\n", mqtt.state());
    }
  }

  // Update NTP time mỗi phút
  timeClient.update();
  if (timeClient.isTimeSet()) {
    ntpLastSync = millis();
    ntpSynced = true;
  }

  if (millis() - lastPub >= PUBLISH_INTERVAL_MS) {
    lastPub = millis();

    float temp = dht.readTemperature();
    float hum  = dht.readHumidity();
    if (isnan(temp) || isnan(hum)) { Serial.println("[DHT] Error"); return; }

    updateOLED(temp, hum);

    // Telemetry: cả sensor data lẫn trạng thái điều khiển
    StaticJsonDocument<384> doc;
    doc["deviceCode"]  = DEVICE_CODE;
    doc["token"]       = deviceToken;
    // Timestamp chỉ mang tính tham khảo; backend dùng thời gian nhận dữ liệu phía server.
    unsigned long epochTime = timeClient.getEpochTime();
    if (epochTime < 1000000000UL) {
      epochTime = (millis() / 1000) + 1609459200UL;
    }
    doc["timestamp"]   = static_cast<uint64_t>(epochTime) * 1000ULL;
    doc["temperature"] = round(temp * 10.0) / 10.0;
    doc["humidity"]    = round(hum  * 10.0) / 10.0;
    JsonObject state   = doc.createNestedObject("_state");
    state["status"]     = acState.isOn ? "on" : "off";
    state["target_temp"]= acState.targetTemp;
    state["mode"]       = acState.mode;
    state["fan_speed"]  = acState.fanSpeed;

    char payload[384];
    serializeJson(doc, payload);
    if (mqtt.publish(telemetryTopic().c_str(), payload)) {
      Serial.printf("[PUB] temp=%.1f hum=%.1f targetTemp=%.1f\n", temp, hum, acState.targetTemp);
    } else {
      Serial.printf("[MQTT] Telemetry publish failed, state=%d\n", mqtt.state());
    }
  }
}
