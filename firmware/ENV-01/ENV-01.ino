
/*
 * ENV-01 - ESP32 SMART HOME
 *
 * HARDWARE:
 *   DHT22 DATA : GPIO21
 *   MQ-2 AO    : GPIO34
 *   BUZZER     : GPIO18 (PN2222)
 *   RELAY IN   : GPIO26 (Active HIGH)
 *   LED RED    : GPIO19
 *   LED GREEN  : GPIO16
 *
 * MQ-2:
 *   Average 10 ADC readings
 *   Gas alarm ON  : RAW > 300
 *   Gas alarm OFF : RAW <= 250
 *
 * MQTT:
 *   Telemetry: iot-monitor/devices/ENV-01/telemetry
 *   Status   : iot-monitor/devices/ENV-01/status
 *   Commands : iot-monitor/devices/ENV-01/commands
 *   ACK      : iot-monitor/devices/ENV-01/acks
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// =====================================================
// 1. WIFI CONFIGURATION
// =====================================================

const char* WIFI_SSID = "FPT-Telecom";
const char* WIFI_PASSWORD = "0367004920";

// =====================================================
// 2. EMQX CLOUD CONFIGURATION
// =====================================================

const char* MQTT_HOST = "w107cc9d.ala.asia-southeast1.emqxsl.com";
const uint16_t MQTT_PORT = 8883;

const char* MQTT_USERNAME = "cvquyet0103";
const char* MQTT_PASSWORD = "123456";

const char* MQTT_CLIENT_ID = "ENV-01-ESP32-REAL";

const char* DEVICE_CODE = "ENV-01";
const char* TOPIC_ROOT = "iot-monitor";

// Use the newly issued device token
const char* DEVICE_AUTH_TOKEN = "34fc87cc1329d86efd157938d0be59639b19651c2af06d00e152a2abdb359726";

// =====================================================
// 3. HARDWARE CONFIGURATION
// =====================================================

#define DHT_PIN       21
#define DHT_TYPE      DHT22

#define MQ2_PIN       34
#define BUZZER_PIN    18
#define RELAY_PIN     26
#define LED_PIN       19
#define POWER_LED_PIN 16

#define RELAY_ACTIVE_HIGH true

DHT dht(DHT_PIN, DHT_TYPE);

// =====================================================
// 4. ALARM THRESHOLDS
// =====================================================

// Temperature alarm
const float TEMP_ALARM_ON  = 35.0;
const float TEMP_ALARM_OFF = 33.5;

// MQ-2 raw ADC alarm
const int GAS_ALARM_ON  = 300;
const int GAS_ALARM_OFF = 250;

// =====================================================
// 5. MQTT TOPICS
// =====================================================

String telemetryTopic;
String statusTopic;
String commandTopic;
String ackTopic;

// =====================================================
// 6. NETWORK OBJECTS
// =====================================================

WiFiClientSecure secureClient;
PubSubClient mqttClient(secureClient);

// =====================================================
// 7. DEVICE STATE
// =====================================================

String deviceToken = DEVICE_AUTH_TOKEN;


void printPayloadMasked(const char* json) {

  String safe(json);

  if (deviceToken.length() > 0) {
    safe.replace(deviceToken, "****");
  }

  Serial.println(safe);
}

// Website-requested fan state
bool manualFanState = false;

// Actual fan state
bool fanState = false;

bool ledState = false;
bool buzzerState = false;

bool temperatureAlarm = false;
bool gasAlarm = false;
bool alarmState = false;

float currentTemperature = NAN;
float currentHumidity = NAN;

int currentGasRaw = 0;

unsigned long lastWiFiAttempt = 0;
unsigned long lastMQTTAttempt = 0;
unsigned long lastTelemetry = 0;
unsigned long lastStatus = 0;
unsigned long lastSensorRead = 0;

const unsigned long WIFI_RETRY_INTERVAL = 15000;
const unsigned long MQTT_RETRY_INTERVAL = 5000;

const unsigned long TELEMETRY_INTERVAL = 5000;
const unsigned long STATUS_INTERVAL = 20000;
const unsigned long SENSOR_INTERVAL = 2500;

// =====================================================
// 8. MQ-2 READING
// =====================================================

// Read MQ-2 using the same method as the successful test code.
// Average 10 ADC readings, with 10 ms between readings.
int readMQ2Average() {

  long total = 0;

  for (int i = 0; i < 10; i++) {
    total += analogRead(MQ2_PIN);
    delay(10);
  }

  return total / 10;
}

// =====================================================
// 9. OUTPUT CONTROL
// =====================================================

void setFan(bool state) {

  fanState = state;

  if (RELAY_ACTIVE_HIGH) {
    digitalWrite(RELAY_PIN, state ? HIGH : LOW);
  } else {
    digitalWrite(RELAY_PIN, state ? LOW : HIGH);
  }

  Serial.print("[OUTPUT] Fan: ");
  Serial.println(fanState ? "ON" : "OFF");
}

void updateOutputs() {

  // Alarm has priority over manual fan control.
  // Fan turns ON when an alarm is active.
  bool requiredFanState = manualFanState || alarmState;

  if (fanState != requiredFanState) {
    setFan(requiredFanState);
  }

  // Red LED follows overall alarm state.
  ledState = alarmState;
  digitalWrite(LED_PIN, ledState ? HIGH : LOW);

  // Buzzer follows overall alarm state.
  // Same HIGH/LOW control method as the successful test code.
  bool requiredBuzzerState = alarmState;

  if (buzzerState != requiredBuzzerState) {

    buzzerState = requiredBuzzerState;

    digitalWrite(
      BUZZER_PIN,
      buzzerState ? HIGH : LOW
    );

    Serial.print("[ALARM] Buzzer: ");
    Serial.println(buzzerState ? "ON" : "OFF");
  }
}

// =====================================================
// 10. PUBLISH DEVICE STATUS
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

  JsonObject gas = sensors.createNestedObject("gas");
  gas["unit"] = "ADC";

  JsonArray actuators = components.createNestedArray("actuators");

  JsonObject fan = actuators.createNestedObject();
  fan["channel"] = 1;
  fan["type"] = "relay";
  fan["label"] = "Quạt cảnh báo";

  JsonObject states = components.createNestedObject("states");

  states["fan"] = fanState ? "ON" : "OFF";
  states["led"] = ledState ? "ON" : "OFF";
  states["buzzer"] = buzzerState ? "ON" : "OFF";

  states["temperatureAlarm"] = temperatureAlarm;
  states["gasAlarm"] = gasAlarm;
  states["alarm"] = alarmState;

  char buffer[768];

  serializeJson(doc, buffer, sizeof(buffer));

  bool success = mqttClient.publish(
    statusTopic.c_str(),
    buffer,
    false
  );

  Serial.println(success
    ? "[MQTT] Published status"
    : "[MQTT] Status publish failed");

  printPayloadMasked(buffer);
}

// =====================================================
// 11. PUBLISH SENSOR TELEMETRY
// =====================================================

void publishTelemetry() {

  if (!mqttClient.connected()) {
    return;
  }

  StaticJsonDocument<384> doc;

  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  doc["timestamp"] = millis();

  // Chỉ gửi 3 giá trị cảm biến cần hiển thị biểu đồ:
  // nhiệt độ, độ ẩm và khí gas. Bỏ các cờ cảnh báo (boolean)
  // để trang giám sát không tạo thêm biểu đồ thừa.
  if (!isnan(currentTemperature)) {
    doc["temperature"] = currentTemperature;
  }

  if (!isnan(currentHumidity)) {
    doc["humidity"] = currentHumidity;
  }

  doc["gas"] = currentGasRaw;

  char buffer[256];

  serializeJson(doc, buffer, sizeof(buffer));

  bool success = mqttClient.publish(
    telemetryTopic.c_str(),
    buffer,
    false
  );

  Serial.println(success
    ? "[MQTT] Telemetry published"
    : "[MQTT] Telemetry publish failed");

  printPayloadMasked(buffer);
}

// =====================================================
// 12. PUBLISH COMMAND ACK
// =====================================================

void publishACK(
  const String& targetTopic,
  const String& commandId,
  const String& action,
  bool success,
  const String& errorMessage = ""
) {

  if (!mqttClient.connected()) {
    return;
  }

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

  printPayloadMasked(buffer);
}

// =====================================================
// 13. HANDLE MQTT COMMANDS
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
  printPayloadMasked(message.c_str());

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
    commandId = "ENV-" + String(millis());
  }

  String targetAckTopic = doc["ackTopic"] | "";

  if (targetAckTopic.length() == 0) {
    targetAckTopic = doc["ack_topic"] | "";
  }

  if (targetAckTopic.length() == 0) {
    targetAckTopic = ackTopic;
  }

  JsonVariant params = doc["payload"];

  // Support nested and direct payload formats.
  if (params.isNull()) {
    params = doc.as<JsonVariant>();
  }

  bool requestedState = false;
  bool validCommand = false;

  // Case 1: setOutput / set_output
  if (action == "setOutput" || action == "set_output") {

    int channel = params["channel"] | 0;

    String state = params["state"] | "";
    state.toUpperCase();

    if (channel == 1 && (state == "ON" || state == "OFF")) {
      requestedState = (state == "ON");
      validCommand = true;
    }
  }

  // Case 2: turn_on / turn_off
  else if (action == "turn_on" || action == "turn_off") {

    requestedState = (action == "turn_on");
    validCommand = true;
  }

  // Execute command
  if (validCommand) {

    manualFanState = requestedState;

    updateOutputs();

    publishStatus();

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
// 14. READ SENSORS AND UPDATE ALARM
// =====================================================

void readSensors() {

  unsigned long now = millis();

  if (now - lastSensorRead < SENSOR_INTERVAL) {
    return;
  }

  lastSensorRead = now;

  bool previousTemperatureAlarm = temperatureAlarm;
  bool previousGasAlarm = gasAlarm;
  bool previousAlarmState = alarmState;

  // -----------------------------
  // Read DHT22
  // -----------------------------

  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();

  if (!isnan(temperature) && !isnan(humidity)) {

    currentTemperature = temperature;
    currentHumidity = humidity;

    // Temperature alarm with hysteresis.
    if (!temperatureAlarm && temperature >= TEMP_ALARM_ON) {
      temperatureAlarm = true;
    }
    else if (temperatureAlarm && temperature <= TEMP_ALARM_OFF) {
      temperatureAlarm = false;
    }

  } else {

    Serial.println("[DHT22] Failed to read sensor");
  }

  // -----------------------------
  // Read MQ-2
  // -----------------------------

  currentGasRaw = readMQ2Average();

  // Gas alarm with hysteresis.
  // ON only when RAW is strictly greater than 200.
  if (!gasAlarm && currentGasRaw > GAS_ALARM_ON) {
    gasAlarm = true;
  }
  else if (gasAlarm && currentGasRaw <= GAS_ALARM_OFF) {
    gasAlarm = false;
  }

  // -----------------------------
  // Combine alarm conditions
  // -----------------------------

  alarmState = temperatureAlarm || gasAlarm;

  // Update physical outputs.
  updateOutputs();

  // -----------------------------
  // Publish status if alarm changes
  // -----------------------------

  if (
    previousAlarmState != alarmState ||
    previousTemperatureAlarm != temperatureAlarm ||
    previousGasAlarm != gasAlarm
  ) {

    Serial.println("[ALARM] State changed");

    Serial.print("Temperature alarm: ");
    Serial.println(temperatureAlarm ? "ACTIVE" : "CLEARED");

    Serial.print("Gas alarm: ");
    Serial.println(gasAlarm ? "ACTIVE" : "CLEARED");

    if (mqttClient.connected()) {
      publishStatus();
    }
  }

  // -----------------------------
  // Serial monitoring
  // -----------------------------

  Serial.print("[SENSOR] Temperature: ");

  if (isnan(currentTemperature)) {
    Serial.print("N/A");
  } else {
    Serial.print(currentTemperature);
  }

  Serial.print(" °C | Humidity: ");

  if (isnan(currentHumidity)) {
    Serial.print("N/A");
  } else {
    Serial.print(currentHumidity);
  }

  Serial.print(" % | MQ2 RAW: ");
  Serial.println(currentGasRaw);

  Serial.print("[DEBUG] Gas alarm: ");
  Serial.println(gasAlarm ? "ACTIVE" : "CLEARED");

  Serial.print("[DEBUG] Temperature alarm: ");
  Serial.println(temperatureAlarm ? "ACTIVE" : "CLEARED");

  Serial.print("[DEBUG] Overall alarm: ");
  Serial.println(alarmState ? "ACTIVE" : "CLEARED");

  Serial.print("[DEBUG] Buzzer state: ");
  Serial.println(buzzerState ? "ON" : "OFF");
}

// =====================================================
// 15. CONNECT WIFI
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
// 16. CONNECT MQTT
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
    true,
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
// 17. SETUP
// =====================================================

void setup() {

  Serial.begin(115200);
  delay(500);

  Serial.println();
  Serial.println("==================================");
  Serial.println("       ENV-01 REAL DEVICE");
  Serial.println("==================================");

  // Initialize GPIO
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(MQ2_PIN, INPUT);
  pinMode(POWER_LED_PIN, OUTPUT);

  // Green LED: device has started
  digitalWrite(POWER_LED_PIN, HIGH);

  // Ensure outputs are OFF at startup
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(LED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  buzzerState = false;

  // Configure ADC exactly like the successful MQ-2 test.
  analogReadResolution(12);
  analogSetPinAttenuation(MQ2_PIN, ADC_11db);

  // Initialize fan output
  setFan(false);

  // Initialize DHT22
  dht.begin();

  // Test buzzer at startup, as in the standalone test.
  Serial.println("[TEST] Checking buzzer...");

  digitalWrite(BUZZER_PIN, HIGH);
  delay(500);
  digitalWrite(BUZZER_PIN, LOW);

  buzzerState = false;

  Serial.println("[TEST] Buzzer check completed");
  Serial.println("[CONFIG] MQ-2 alarm ON when RAW > 200");
  Serial.println("[CONFIG] MQ-2 alarm OFF when RAW <= 150");

  // Create MQTT topics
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

  // TLS for prototype
  secureClient.setInsecure();

  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);

  mqttClient.setKeepAlive(30);
  mqttClient.setSocketTimeout(5);
  mqttClient.setBufferSize(1024);

  // Initialize WiFi
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  lastWiFiAttempt = millis();

  Serial.println("[WIFI] Starting connection...");
}

// =====================================================
// 18. MAIN LOOP
// =====================================================

void loop() {

  connectWiFi();

  if (WiFi.status() == WL_CONNECTED) {
    connectMQTT();
  }

  // Read sensors even if MQTT is disconnected.
  readSensors();

  if (mqttClient.connected()) {

    mqttClient.loop();

    unsigned long now = millis();

    // Publish telemetry every 5 seconds.
    if (now - lastTelemetry >= TELEMETRY_INTERVAL) {
      lastTelemetry = now;
      publishTelemetry();
    }

    // Publish heartbeat every 20 seconds.
    if (now - lastStatus >= STATUS_INTERVAL) {
      lastStatus = now;
      publishStatus();
    }
  }
}
