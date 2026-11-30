/*
 * HVAC-01 - ESP32 Smart Home
 * Hardware:
 *   DHT22 DATA : GPIO21
 *   Relay IN   : GPIO26 (Active HIGH)
 *   LED        : GPIO25
 *
 * MQTT:
 *   Telemetry: iot-monitor/devices/HVAC-01/telemetry
 *   Status   : iot-monitor/devices/HVAC-01/status
 *   Commands : iot-monitor/devices/HVAC-01/commands
 *   ACK      : iot-monitor/devices/HVAC-01/acks
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// Token danh tính nạp sẵn tại nhà máy cho thiết bị này (file tự sinh, không commit).
#include "device_secrets.h"

// =====================================================
// 1. WIFI CONFIGURATION
// =====================================================

const char* WIFI_SSID = "FPT-Telecom";
const char* WIFI_PASSWORD = "0367004920";

// =====================================================
// 2. EMQX CLOUD CONFIGURATION
// =====================================================

// Hostname của EMQX Cloud project hiện tại
const char* MQTT_HOST = "w107cc9d.ala.asia-southeast1.emqxsl.com";
const uint16_t MQTT_PORT = 8883;

// Điền thông tin xác thực trong EMQX Cloud
const char* MQTT_USERNAME = "cvquyet0103";
const char* MQTT_PASSWORD = "123456";

// Client ID phải khác simulator và backend
const char* MQTT_CLIENT_ID = "HVAC-01-ESP32-REAL";

const char* DEVICE_CODE = "HVAC-01";
const char* TOPIC_ROOT = "iot-monitor";

// =====================================================
// 3. HARDWARE CONFIGURATION
// =====================================================

#define DHT_PIN 21
#define DHT_TYPE DHT22

#define RELAY_PIN 26
#define LED_PIN 25

// Relay của bạn đã kiểm tra: HIGH = bật
#define RELAY_ACTIVE_HIGH true

DHT dht(DHT_PIN, DHT_TYPE);

// =====================================================
// 4. MQTT TOPICS
// =====================================================

String telemetryTopic;
String statusTopic;
String commandTopic;
String ackTopic;

// =====================================================
// 5. NETWORK OBJECTS
// =====================================================

WiFiClientSecure secureClient;
PubSubClient mqttClient(secureClient);

// =====================================================
// 6. DEVICE STATE
// =====================================================

// Token danh tính nạp sẵn tại nhà máy: thiết bị chỉ cần cấp nguồn là chạy.
String deviceToken = DEVICE_AUTH_TOKEN;

bool fanState = false;
bool ledState = false;

unsigned long lastWiFiAttempt = 0;
unsigned long lastMQTTAttempt = 0;
unsigned long lastTelemetry = 0;
unsigned long lastStatus = 0;

const unsigned long WIFI_RETRY_INTERVAL = 15000;
const unsigned long MQTT_RETRY_INTERVAL = 5000;

const unsigned long TELEMETRY_INTERVAL = 5000;
const unsigned long STATUS_INTERVAL = 20000;

// =====================================================
// 7. OUTPUT CONTROL
// =====================================================

void setFan(bool state) {
  fanState = state;
  ledState = state;

  if (RELAY_ACTIVE_HIGH) {
    digitalWrite(RELAY_PIN, state ? HIGH : LOW);
  } else {
    digitalWrite(RELAY_PIN, state ? LOW : HIGH);
  }

  digitalWrite(LED_PIN, ledState ? HIGH : LOW);

  Serial.print("[OUTPUT] Fan: ");
  Serial.println(fanState ? "ON" : "OFF");
}

// =====================================================
// 8. PUBLISH DEVICE STATUS
// =====================================================

void publishStatus() {
  if (!mqttClient.connected()) {
    return;
  }

  StaticJsonDocument<768> doc;

  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  doc["deviceType"] = "hybrid";
  doc["status"] = "online";
  doc["online"] = true;
  doc["timestamp"] = millis();

  JsonObject components = doc.createNestedObject("components");

  JsonObject sensors = components.createNestedObject("sensors");

  JsonObject temperature = sensors.createNestedObject("temperature");
  temperature["unit"] = "°C";

  JsonObject humidity = sensors.createNestedObject("humidity");
  humidity["unit"] = "%";

  JsonArray actuators = components.createNestedArray("actuators");

  JsonObject fan = actuators.createNestedObject();
  fan["channel"] = 1;
  fan["type"] = "relay";
  fan["label"] = "Quạt";

  JsonObject states = components.createNestedObject("states");
  states["fan"] = fanState ? "ON" : "OFF";
  states["led"] = ledState ? "ON" : "OFF";

  char buffer[768];
  size_t length = serializeJson(doc, buffer, sizeof(buffer));

  bool success = mqttClient.publish(
    statusTopic.c_str(),
    buffer,
    false
  );

  Serial.println(success
    ? "[MQTT] Published status"
    : "[MQTT] Status publish failed");

  Serial.println(buffer);
}

// =====================================================
// 9. PUBLISH SENSOR TELEMETRY
// =====================================================

void publishTelemetry() {
  if (!mqttClient.connected()) {
    return;
  }

  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();

  if (isnan(temperature) || isnan(humidity)) {
    Serial.println("[DHT22] Failed to read sensor");
    return;
  }

  StaticJsonDocument<384> doc;

  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  doc["timestamp"] = millis();
  doc["temperature"] = temperature;
  doc["humidity"] = humidity;

  char buffer[384];
  serializeJson(doc, buffer, sizeof(buffer));

  bool success = mqttClient.publish(
    telemetryTopic.c_str(),
    buffer,
    false
  );

  Serial.println(success
    ? "[MQTT] Telemetry published"
    : "[MQTT] Telemetry publish failed");

  Serial.print("[SENSOR] Temperature: ");
  Serial.print(temperature);
  Serial.print(" °C | Humidity: ");
  Serial.print(humidity);
  Serial.println(" %");

  Serial.println(buffer);
}

// =====================================================
// 10. PUBLISH COMMAND ACK
// =====================================================

void publishACK(
  const String& targetTopic,
  const String& commandId,
  const String& action,
  bool success,
  const String& errorMessage = ""
) {
  StaticJsonDocument<384> doc;

  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  doc["commandId"] = commandId;
  doc["action"] = action;
  doc["status"] = success ? "acked" : "failed";
  doc["timestamp"] = millis();

  if (!success) {
    doc["error"] = errorMessage;
  }

  char buffer[384];
  serializeJson(doc, buffer, sizeof(buffer));

  bool published = mqttClient.publish(
    targetTopic.c_str(),
    buffer,
    false
  );

  Serial.println(published
    ? "[MQTT] ACK published"
    : "[MQTT] ACK publish failed");

  Serial.println(buffer);
}

// =====================================================
// 11. HANDLE MQTT COMMANDS
// =====================================================

void mqttCallback(
  char* topic,
  byte* payload,
  unsigned int length
) {
  Serial.println();
  Serial.println("========== MQTT COMMAND ==========");

  Serial.print("Topic: ");
  Serial.println(topic);

  String message;
  message.reserve(length + 1);

  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }

  Serial.print("Payload: ");
  Serial.println(message);

  StaticJsonDocument<768> doc;

  DeserializationError error = deserializeJson(doc, message);

  if (error) {
    Serial.println("[ERROR] Invalid JSON");
    return;
  }

  String action = doc["action"] | "";
  String commandId = doc["commandId"] | "";

  if (commandId.length() == 0) {
    commandId = doc["command_id"] | "";
  }

  if (commandId.length() == 0) {
    commandId = "HVAC-" + String(millis());
  }

  String targetAckTopic = doc["ackTopic"] | "";

  if (targetAckTopic.length() == 0) {
    targetAckTopic = doc["ack_topic"] | "";
  }

  if (targetAckTopic.length() == 0) {
    targetAckTopic = ackTopic;
  }

  JsonVariant params = doc["payload"];

  // Hỗ trợ thêm dạng payload trực tiếp
  if (params.isNull()) {
    params = doc.as<JsonVariant>();
  }

  bool requestedState = false;
  bool validCommand = false;

  // ---------------------------------------------------
  // Trường hợp 1: setOutput
  // ---------------------------------------------------

  if (action == "setOutput" || action == "set_output") {
    int channel = params["channel"] | 0;

    String state = params["state"] | "";
    state.toUpperCase();

    if (channel == 1 && (state == "ON" || state == "OFF")) {
      requestedState = (state == "ON");
      validCommand = true;
    }
  }

  // ---------------------------------------------------
  // Trường hợp 2: turn_on / turn_off
  // ---------------------------------------------------

  else if (action == "turn_on" || action == "turn_off") {
    requestedState = (action == "turn_on");
    validCommand = true;
  }

  // ---------------------------------------------------
  // Thực hiện lệnh
  // ---------------------------------------------------

  if (validCommand) {
    setFan(requestedState);

    // Gửi trạng thái thiết bị sau khi điều khiển
    publishStatus();

    // Xác nhận lệnh
    publishACK(
      targetAckTopic,
      commandId,
      action,
      true
    );
  } else {
    Serial.println("[ERROR] Unsupported command");

    publishACK(
      targetAckTopic,
      commandId,
      action,
      false,
      "Unsupported action, channel or state"
    );
  }

  Serial.println("==================================");
}

// =====================================================
// 12. CONNECT WIFI
// =====================================================

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }

  unsigned long now = millis();

  if (now - lastWiFiAttempt < WIFI_RETRY_INTERVAL) {
    return;
  }

  lastWiFiAttempt = now;

  Serial.println("[WIFI] Connecting...");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

// =====================================================
// 13. CONNECT MQTT
// =====================================================

void connectMQTT() {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  if (mqttClient.connected()) {
    return;
  }

  unsigned long now = millis();

  if (now - lastMQTTAttempt < MQTT_RETRY_INTERVAL) {
    return;
  }

  lastMQTTAttempt = now;

  Serial.println("[MQTT] Connecting to EMQX Cloud...");

  StaticJsonDocument<192> willDoc;

  willDoc["deviceCode"] = DEVICE_CODE;
  willDoc["token"] = deviceToken;
  willDoc["status"] = "offline";
  willDoc["online"] = false;

  char willMessage[192];
  serializeJson(willDoc, willMessage, sizeof(willMessage));

  bool connected = mqttClient.connect(
    MQTT_CLIENT_ID,
    MQTT_USERNAME,
    MQTT_PASSWORD,
    statusTopic.c_str(),
    1,
    false,
    willMessage
  );

  if (connected) {
    Serial.println("[MQTT] Connected to EMQX Cloud!");

    bool subscribed = mqttClient.subscribe(
      commandTopic.c_str(),
      1
    );

    Serial.println(subscribed
      ? "[MQTT] Subscribed to commands"
      : "[MQTT] Subscribe failed");

    publishStatus();

    lastStatus = millis();
  } else {
    Serial.print("[MQTT] Connection failed. State: ");
    Serial.println(mqttClient.state());
  }
}

// =====================================================
// 14. SETUP
// =====================================================

void setup() {
  Serial.begin(115200);

  delay(500);

  Serial.println();
  Serial.println("==================================");
  Serial.println("       HVAC-01 REAL DEVICE");
  Serial.println("==================================");

  // Đảm bảo relay OFF khi khởi động
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);

  setFan(false);

  // Khởi động DHT22
  dht.begin();

  // Tạo MQTT topics
  telemetryTopic =
    String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/telemetry";

  statusTopic =
    String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/status";

  commandTopic =
    String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/commands";

  ackTopic =
    String(TOPIC_ROOT) + "/devices/" + DEVICE_CODE + "/acks";

  Serial.println("[CONFIG] Device: " + String(DEVICE_CODE));
  Serial.println("[CONFIG] Telemetry: " + telemetryTopic);
  Serial.println("[CONFIG] Status: " + statusTopic);
  Serial.println("[CONFIG] Commands: " + commandTopic);
  Serial.println("[CONFIG] ACK: " + ackTopic);

  // TLS cho ESP32
  // Chỉ phù hợp thử nghiệm prototype.
  secureClient.setInsecure();

  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);

  mqttClient.setKeepAlive(30);
  mqttClient.setSocketTimeout(5);
  mqttClient.setBufferSize(1024);

  // Bắt đầu kết nối Wi-Fi
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  lastWiFiAttempt = millis();

  Serial.println("[WIFI] Starting connection...");
}

// =====================================================
// 15. MAIN LOOP
// =====================================================

void loop() {
  connectWiFi();

  if (WiFi.status() == WL_CONNECTED) {
    connectMQTT();
  }

  if (mqttClient.connected()) {
    mqttClient.loop();

    unsigned long now = millis();

    // Gửi dữ liệu cảm biến mỗi 5 giây
    if (now - lastTelemetry >= TELEMETRY_INTERVAL) {
      lastTelemetry = now;
      publishTelemetry();
    }

    // Gửi heartbeat/status mỗi 20 giây
    if (now - lastStatus >= STATUS_INTERVAL) {
      lastStatus = now;
      publishStatus();
    }
  }
}
