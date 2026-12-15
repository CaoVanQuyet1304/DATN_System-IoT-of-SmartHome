
/*
 * ENV-01 - ESP32 SMART HOME
 * DHT22 + MQ-2 + MQTT + WiFi Failover
 *
 * DHT22 DATA : GPIO21
 * MQ-2 AO    : GPIO34 
 * BUZZER     : GPIO18
 * RELAY      : GPIO26 (Active HIGH)
 * LED RED    : GPIO19
 * LED GREEN  : GPIO16
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <Preferences.h>
#include <math.h>

// =====================================================
// 1. MQ2 STRUCT - KHAI BAO TRUOC CAC HAM
// =====================================================

typedef struct MQ2Reading {
  int raw;
  float vGpio;
  float vAO;
  float rs;
  float ratio;
  float lpg;
  float smoke;
  bool valid;
} MQ2Reading;

// Khai bao prototype de Arduino IDE nhan dien kieu
MQ2Reading readMQ2();
bool calibrateR0();

// =====================================================
// 2. WIFI CONFIGURATION
// =====================================================

// Dien thong tin WiFi cua ban vao day
// Wi-Fi 1: Home
const char* WIFI_HOME_SSID = "FPT-Telecom";
const char* WIFI_HOME_PASSWORD = "0367004920";

// Wi-Fi 2: Phone Hotspot
const char* WIFI_PHONE_SSID = "TECNO_POVA_5";
const char* WIFI_PHONE_PASSWORD = "01032004";

// Wi-Fi 3: School Wi-Fi (No password)
const char* WIFI_SCHOOL_SSID = "HUMG_GUETST";
const char* WIFI_SCHOOL_PASSWORD = "";

// Wi-Fi 4: Room Wi-Fi
const char* WIFI_ROOM_SSID = "P203";
const char* WIFI_ROOM_PASSWORD = "203100203";

struct WiFiNetwork {
  const char* ssid;
  const char* password;
  const char* name;
};

WiFiNetwork wifiNetworks[] = {
  {WIFI_PHONE_SSID, WIFI_PHONE_PASSWORD, "Phone Hotspot"},
  {WIFI_SCHOOL_SSID, WIFI_SCHOOL_PASSWORD, "School Wi-Fi"},
  {WIFI_ROOM_SSID, WIFI_ROOM_PASSWORD, "Room Wi-Fi"},
  {WIFI_HOME_SSID, WIFI_HOME_PASSWORD, "Home Wi-Fi"}
};

const int WIFI_NETWORK_COUNT =
  sizeof(wifiNetworks) / sizeof(wifiNetworks[0]);

const unsigned long WIFI_CONNECT_TIMEOUT = 12000;
const unsigned long WIFI_RETRY_INTERVAL = 15000;
const int MQTT_FAILOVER_LIMIT = 3;

// =====================================================
// 3. MQTT CONFIGURATION
// =====================================================

const char* MQTT_HOST =
  "w107cc9d.ala.asia-southeast1.emqxsl.com";

const uint16_t MQTT_PORT = 8883;

const char* MQTT_USERNAME = "cvquyet0103";
const char* MQTT_PASSWORD = "123456";

const char* MQTT_CLIENT_ID = "ENV-01-ESP32-REAL";
const char* DEVICE_CODE = "ENV-01";
const char* TOPIC_ROOT = "iot-monitor";

const char* DEVICE_AUTH_TOKEN = "34fc87cc1329d86efd157938d0be59639b19651c2af06d00e152a2abdb359726";

// =====================================================
// 4. HARDWARE CONFIGURATION
// =====================================================

#define DHT_PIN 21
#define DHT_TYPE DHT22

#define MQ2_PIN 34
#define BUZZER_PIN 18
#define RELAY_PIN 26
#define LED_PIN 19
#define POWER_LED_PIN 16

#define RELAY_ACTIVE_HIGH true
#define GAS_TELEMETRY_IN_PPM true

DHT dht(DHT_PIN, DHT_TYPE);

// =====================================================
// 5. MQ2 CONFIGURATION
// =====================================================

const float MQ2_VCC = 5.0f;
const float MQ2_RL_KOHM = 5.0f;

const float DIV_R_TOP = 10.0f;
const float DIV_R_BOT = 10.0f;

const float DIV_FACTOR =
  (DIV_R_TOP + DIV_R_BOT) / DIV_R_BOT;

const float MQ2_RL_EFF =
  (MQ2_RL_KOHM * (DIV_R_TOP + DIV_R_BOT)) /
  (MQ2_RL_KOHM + DIV_R_TOP + DIV_R_BOT);

const float MQ2_CLEAN_AIR_RATIO = 9.8f;

const unsigned long MQ2_WARMUP_MS = 120000UL;

// =====================================================
// 6. ALARM THRESHOLDS
// =====================================================

const float TEMP_ALARM_ON = 35.0f;
const float TEMP_ALARM_OFF = 33.5f;

// Ngưỡng cảnh báo còi gas dựa TRỰC TIẾP trên giá trị ADC (RAW) TUYỆT ĐỐI đọc từ
// chân AO - đúng bằng con số "RAW" hiển thị trên Serial, KHÔNG phải mức vượt nền.
//   - Còi BẬT khi RAW >= GAS_ALARM_RAW_ON (2500: chỉ khi xì ga thật mạnh).
//   - Còi TẮT khi RAW đã trở về sát nền không khí sạch, tức mức vượt nền
//     (RAW - nền) <= GAS_ADC_DELTA_OFF (10: tắt hẳn khi gần như sạch).
// Giá trị ppm gửi lên hệ thống được quy đổi TUYẾN TÍNH từ mức vượt nền:
//   ppm = GAS_CLEAN_AIR_PPM + (RAW - gasAdcBaseline) * GAS_PPM_PER_ADC
// Ở không khí sạch ppm xấp xỉ GAS_CLEAN_AIR_PPM (KHÁC 0) và dao động nhẹ. Khi
// xì nhẹ (vượt nền vài chục -> vài trăm ADC) ppm dưới 2000 -> vượt ngưỡng luật
// tự động để test nhưng còi KHÔNG kêu; chỉ khi xì đủ mạnh (RAW >= 2500) còi mới
// kêu thật. Các hằng số dưới đây có thể tinh chỉnh trong lúc test (xem log Serial).
const float GAS_CLEAN_AIR_PPM = 20.0f;   // ppm nền ở không khí sạch (khác 0)
const float GAS_PPM_PER_ADC = 4.0f;      // ppm quy đổi cho mỗi 1 ADC vượt nền
const int   GAS_ALARM_RAW_ON = 2500;     // còi BẬT khi RAW (ADC tuyệt đối) >= 2500
const int   GAS_ADC_DELTA_OFF = 10;      // còi TẮT khi RAW chỉ còn vượt nền <= 10
const float GAS_PPM_MIN = 5.0f;
const float GAS_PPM_MAX = 10000.0f;

// Khi giá trị gas thay đổi đủ lớn so với lần gửi telemetry gần nhất, gửi NGAY
// (không chờ hết chu kỳ) để xung xì gas ngắn (~1s) vẫn kịp tới server và kích
// hoạt luật tự động, tránh bị chu kỳ gửi 5s bỏ sót.
const float GAS_TELEMETRY_JUMP_PPM = 100.0f;

// =====================================================
// 7. NETWORK OBJECTS
// =====================================================

WiFiClientSecure secureClient;
PubSubClient mqttClient(secureClient);

String telemetryTopic;
String statusTopic;
String commandTopic;
String ackTopic;

String deviceToken = DEVICE_AUTH_TOKEN;

// =====================================================
// 8. DEVICE STATE
// =====================================================

bool manualFanState = false;
bool fanState = false;
bool ledState = false;
bool buzzerState = false;

bool temperatureAlarm = false;
bool gasAlarm = false;
bool alarmState = false;

float currentTemperature = NAN;
float currentHumidity = NAN;

MQ2Reading mq2 = {
  0, 0, 0, 0, 0, 0, 0, false
};

Preferences prefs;

float R0 = 10.0f;
bool r0Valid = false;
bool mq2Ready = false;

// Nen ADC chan AO khi khong khi sach (hieu chuan tu dong cung luc voi R0).
int gasAdcBaseline = 0;

bool forceTelemetry = false;

// Giá trị gas (ppm) của lần gửi telemetry gần nhất, dùng để phát hiện thay đổi
// lớn và gửi sớm (xem GAS_TELEMETRY_JUMP_PPM).
float lastTelemetryGasPpm = 0.0f;

unsigned long lastMQTTAttempt = 0;
unsigned long lastTelemetry = 0;
unsigned long lastStatus = 0;
unsigned long lastDhtRead = 0;
unsigned long lastMq2Read = 0;
unsigned long lastSerialPrint = 0;

const unsigned long MQTT_RETRY_INTERVAL = 5000;
const unsigned long TELEMETRY_INTERVAL = 5000;
const unsigned long STATUS_INTERVAL = 20000;
const unsigned long DHT_INTERVAL = 2500;
const unsigned long MQ2_INTERVAL = 500;
const unsigned long SERIAL_PRINT_INTERVAL = 2500;

int currentWiFiIndex = -1;
int wifiAttemptIndex = -1;
int nextWiFiIndex = 0;

bool wifiAttemptInProgress = false;
bool wifiCycleWaiting = false;

unsigned long wifiAttemptStarted = 0;
unsigned long lastWiFiCycle = 0;

int mqttConsecutiveFailures = 0;

// =====================================================
// 9. UTILITY
// =====================================================

void printPayloadMasked(const char* json) {
  String safe(json);

  if (deviceToken.length() > 0) {
    safe.replace(deviceToken, "****");
  }

  Serial.println(safe);
}

// =====================================================
// 9b. MEDIAN FILTER (chong xung nhieu MQ-2)
// =====================================================

// Cua so truot giu N mau gan nhat. Loc trung vi loai bo cac xung
// nhieu don le (spike) nhung van giu nguyen muc gia tri that khi
// co khi gas that su. Cua so ngan (3 mau) + lay mau nhanh (500ms)
// de khong bo sot lan xi ga ngan (~1s) tren bieu do.
const int MQ2_MEDIAN_WINDOW = 3;

long mq2RawWindow[MQ2_MEDIAN_WINDOW] = {0};
long mq2MvWindow[MQ2_MEDIAN_WINDOW] = {0};
int mq2WindowCount = 0;
int mq2WindowIndex = 0;

long medianOfLong(long* values, int count) {
  long tmp[MQ2_MEDIAN_WINDOW];

  for (int i = 0; i < count; i++) {
    tmp[i] = values[i];
  }

  // Sap xep noi bot de tim trung vi
  for (int i = 1; i < count; i++) {
    long key = tmp[i];
    int j = i - 1;

    while (j >= 0 && tmp[j] > key) {
      tmp[j + 1] = tmp[j];
      j--;
    }

    tmp[j + 1] = key;
  }

  if (count % 2 == 1) {
    return tmp[count / 2];
  }

  return (tmp[count / 2 - 1] + tmp[count / 2]) / 2;
}

// =====================================================
// 10. MQ2 PPM CALCULATION
// =====================================================

// Quy doi gia tri ADC chan AO sang ppm theo ti le TUYEN TINH tren muc vuot nen
// (khong khi sach): ppm = GAS_CLEAN_AIR_PPM + (RAW - nen) * GAS_PPM_PER_ADC.
// Gia tri luon co muc nen GAS_CLEAN_AIR_PPM nen o khong khi sach van dao dong
// nhe va KHONG BAO GIO bang 0 (khong khi sach van co cac khi khac).
float gasPpmFromAdc(int raw) {
  if (gasAdcBaseline <= 0) {
    return GAS_CLEAN_AIR_PPM; // chua hieu chuan nen nhung van tra ve muc nen khac 0
  }

  long delta = (long)raw - (long)gasAdcBaseline;

  float ppm = GAS_CLEAN_AIR_PPM + (float)delta * GAS_PPM_PER_ADC;

  if (ppm < GAS_PPM_MIN) ppm = GAS_PPM_MIN;
  if (ppm > GAS_PPM_MAX) ppm = GAS_PPM_MAX;

  return ppm;
}

// =====================================================
// 11. READ MQ2
// =====================================================

MQ2Reading readMQ2() {
  const int N = 16;

  long sumRaw = 0;
  long sumMv = 0;

  for (int i = 0; i < N; i++) {
    sumRaw += analogRead(MQ2_PIN);
    sumMv += analogReadMilliVolts(MQ2_PIN);
    delay(5);
  }

  MQ2Reading r = {};

  // Day mau trung binh vao cua so truot roi lay trung vi de loai bo
  // cac xung nhieu don le cua MQ-2 (tranh gia tri ppm nhay vot 8000/10000).
  mq2RawWindow[mq2WindowIndex] = sumRaw / N;
  mq2MvWindow[mq2WindowIndex]  = sumMv / N;

  mq2WindowIndex = (mq2WindowIndex + 1) % MQ2_MEDIAN_WINDOW;

  if (mq2WindowCount < MQ2_MEDIAN_WINDOW) {
    mq2WindowCount++;
  }

  r.raw = (int)medianOfLong(mq2RawWindow, mq2WindowCount);
  r.vGpio = medianOfLong(mq2MvWindow, mq2WindowCount) / 1000.0f;
  r.vAO = r.vGpio * DIV_FACTOR;

  r.valid =
    (r.vAO >= 0.05f) &&
    (r.vAO < MQ2_VCC - 0.05f);

  float vAO = r.vAO;

  if (vAO < 0.01f) vAO = 0.01f;
  if (vAO > MQ2_VCC - 0.01f)
    vAO = MQ2_VCC - 0.01f;

  r.rs =
    MQ2_RL_EFF * (MQ2_VCC - vAO) / vAO;

  r.ratio =
    (R0 > 0.0f) ? (r.rs / R0) : 0.0f;

  // Gas và khói cùng đọc từ 1 cảm biến MQ-2 (chân AO) nên dùng chung cách quy
  // đổi tuyến tính với mức nền khác 0. Nhờ đó khói KHÔNG còn bị đẩy kịch khung
  // 10000 ppm mỗi khi có cảnh báo mà tăng/giảm mượt theo nồng độ thực tế.
  r.lpg = gasPpmFromAdc(r.raw);
  r.smoke = gasPpmFromAdc(r.raw);

  return r;
}

// =====================================================
// 12. MQ2 CALIBRATION
// =====================================================

bool calibrateR0() {
  Serial.println("[MQ2] Bắt đầu hiệu chuẩn R0...");

  const int N = 20;
  float sum = 0.0f;
  long rawSum = 0;
  int ok = 0;

  for (int i = 0; i < N; i++) {
    MQ2Reading r = readMQ2();

    if (r.valid) {
      sum += r.rs;
      rawSum += r.raw;
      ok++;
    }

    delay(50);
  }

  if (ok < N / 2) {
    Serial.println("[MQ2] Hiệu chuẩn thất bại: điện áp đo được không hợp lệ");
    return false;
  }

  float newR0 =
    (sum / ok) / MQ2_CLEAN_AIR_RATIO;

  if (newR0 < 0.5f || newR0 > 500.0f) {
    Serial.println("[MQ2] Hiệu chuẩn thất bại: giá trị R0 bất thường");
    return false;
  }

  R0 = newR0;
  r0Valid = true;

  // Nen ADC chan AO khi khong khi sach -> dung de quy doi ADC -> ppm va so sanh nguong coi.
  gasAdcBaseline = (int)(rawSum / ok);

  prefs.putFloat("r0", R0);
  prefs.putInt("adcBase", gasAdcBaseline);

  Serial.printf("[MQ2] Hiệu chuẩn thành công, giá trị R0 = %.2f kOhm\n", R0);
  Serial.printf("[MQ2] Nền ADC chân AO (không khí sạch) = %d\n", gasAdcBaseline);

  return true;
}

// =====================================================
// 13. OUTPUT CONTROL
// =====================================================

void setFan(bool state) {
  fanState = state;

  if (RELAY_ACTIVE_HIGH) {
    digitalWrite(RELAY_PIN, state ? HIGH : LOW);
  } else {
    digitalWrite(RELAY_PIN, state ? LOW : HIGH);
  }

  Serial.println(
    fanState ? "[QUẠT] Đã BẬT quạt thông gió" : "[QUẠT] Đã TẮT quạt thông gió"
  );
}

void updateOutputs() {
  bool requiredFanState =
    manualFanState || alarmState;

  if (fanState != requiredFanState) {
    setFan(requiredFanState);
  }

  ledState = alarmState;
  digitalWrite(LED_PIN, ledState ? HIGH : LOW);

  bool requiredBuzzerState = alarmState;

  if (buzzerState != requiredBuzzerState) {
    buzzerState = requiredBuzzerState;

    digitalWrite(
      BUZZER_PIN,
      buzzerState ? HIGH : LOW
    );

    Serial.println(
      buzzerState ? "[CÒI] Đã BẬT còi cảnh báo" : "[CÒI] Đã TẮT còi cảnh báo"
    );
  }
}

// =====================================================
// 14. PUBLISH STATUS
// =====================================================

void publishStatus() {
  if (!mqttClient.connected()) return;

  StaticJsonDocument<768> doc;

  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  doc["deviceType"] = "hybrid";
  doc["status"] = "online";
  doc["online"] = true;
  doc["timestamp"] = millis();

  JsonObject components =
    doc.createNestedObject("components");

  JsonObject sensors =
    components.createNestedObject("sensors");

  JsonObject temperature =
    sensors.createNestedObject("temperature");
  temperature["unit"] = "°C";

  JsonObject humidity =
    sensors.createNestedObject("humidity");
  humidity["unit"] = "%";

  JsonObject gas =
    sensors.createNestedObject("gas");

#if GAS_TELEMETRY_IN_PPM
  gas["unit"] = "ppm";
#else
  gas["unit"] = "ADC";
#endif

  // Khai báo cảm biến khói (gửi kèm trong telemetry) để hệ thống hiển thị
  // và cho phép cấu hình ngưỡng cảnh báo khói trên trang Cài đặt.
  JsonObject smoke =
    sensors.createNestedObject("smoke");

  smoke["unit"] = "ppm";

  JsonArray actuators =
    components.createNestedArray("actuators");

  JsonObject fan = actuators.createNestedObject();

  fan["channel"] = 1;
  fan["type"] = "relay";
  fan["label"] = "Quat canh bao";

  JsonObject states =
    components.createNestedObject("states");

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

  Serial.println(
    success ? "[MQTT] Đã gửi bản tin trạng thái thiết bị"
            : "[MQTT] Gửi bản tin trạng thái thất bại"
  );

  printPayloadMasked(buffer);
}

// =====================================================
// 15. PUBLISH TELEMETRY
// =====================================================

void publishTelemetry() {
  if (!mqttClient.connected()) return;

  StaticJsonDocument<512> doc;

  doc["deviceCode"] = DEVICE_CODE;
  doc["token"] = deviceToken;
  doc["timestamp"] = millis();

  if (!isnan(currentTemperature)) {
    doc["temperature"] = currentTemperature;
  }

  if (!isnan(currentHumidity)) {
    doc["humidity"] = currentHumidity;
  }

#if GAS_TELEMETRY_IN_PPM
  doc["gas"] = roundf(mq2.lpg * 10.0f) / 10.0f;
#else
  doc["gas"] = mq2.raw;
#endif

  doc["smoke"] = roundf(mq2.smoke * 10.0f) / 10.0f;

  char buffer[512];

  serializeJson(doc, buffer, sizeof(buffer));

  bool success = mqttClient.publish(
    telemetryTopic.c_str(),
    buffer,
    false
  );

  Serial.println(
    success ? "[MQTT] Đã gửi bản tin dữ liệu cảm biến"
            : "[MQTT] Gửi bản tin dữ liệu cảm biến thất bại"
  );

  // Ghi nhớ giá trị gas vừa gửi để so sánh cho lần phát hiện nhảy vọt tiếp theo.
  lastTelemetryGasPpm = mq2.lpg;

  printPayloadMasked(buffer);
}

// =====================================================
// 16. PUBLISH ACK
// =====================================================

void publishACK(
  const String& targetTopic,
  const String& commandId,
  const String& action,
  bool success,
  const String& errorMessage = ""
) {
  if (!mqttClient.connected()) return;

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

  Serial.println(
    published ? "[MQTT] Đã gửi bản tin phản hồi lệnh"
              : "[MQTT] Gửi bản tin phản hồi lệnh thất bại"
  );

  printPayloadMasked(buffer);
}

// =====================================================
// 17. MQTT CALLBACK
// =====================================================

void mqttCallback(
  char* topic,
  byte* payload,
  unsigned int length
) {
  Serial.println("========== NHẬN LỆNH TỪ SERVER ==========");
  Serial.print("Chủ đề nhận: ");
  Serial.println(topic);

  String message;
  message.reserve(length + 1);

  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }

  printPayloadMasked(message.c_str());

  StaticJsonDocument<768> doc;

  DeserializationError error =
    deserializeJson(doc, message);

  if (error) {
    Serial.println("[MQTT] Bản tin lệnh không đúng định dạng JSON");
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

  if (action == "calibrate_mq2") {
    bool ok = false;
    String err = "";

    if (millis() < MQ2_WARMUP_MS) {
      err = "MQ2 is still warming up";
    } else {
      ok = calibrateR0();

      if (!ok) {
        err = "Calibration failed";
      }
    }

    publishACK(
      targetAckTopic,
      commandId,
      action,
      ok,
      err
    );

    return;
  }

  JsonVariant params = doc["payload"];

  if (params.isNull()) {
    params = doc.as<JsonVariant>();
  }

  bool requestedState = false;
  bool validCommand = false;

  if (
    action == "setOutput" ||
    action == "set_output"
  ) {
    int channel = params["channel"] | 0;

    String state = params["state"] | "";
    state.toUpperCase();

    if (
      channel == 1 &&
      (state == "ON" || state == "OFF")
    ) {
      requestedState = (state == "ON");
      validCommand = true;
    }
  } else if (
    action == "turn_on" ||
    action == "turn_off"
  ) {
    requestedState = (action == "turn_on");
    validCommand = true;
  }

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
    publishACK(
      targetAckTopic,
      commandId,
      action,
      false,
      "Unsupported action, channel or state"
    );
  }
}

// =====================================================
// 18. READ SENSORS
// =====================================================

void readSensors() {
  unsigned long now = millis();

  bool previousTemperatureAlarm = temperatureAlarm;
  bool previousGasAlarm = gasAlarm;
  bool previousAlarmState = alarmState;

  bool didSomething = false;

  // DHT22
  if (now - lastDhtRead >= DHT_INTERVAL) {
    lastDhtRead = now;
    didSomething = true;

    float temperature = dht.readTemperature();
    float humidity = dht.readHumidity();

    if (!isnan(temperature) && !isnan(humidity)) {
      currentTemperature = temperature;
      currentHumidity = humidity;

      if (
        !temperatureAlarm &&
        temperature >= TEMP_ALARM_ON
      ) {
        temperatureAlarm = true;
      } else if (
        temperatureAlarm &&
        temperature <= TEMP_ALARM_OFF
      ) {
        temperatureAlarm = false;
      }
    } else {
      Serial.println("[DHT22] Đọc nhiệt độ/độ ẩm thất bại");
    }
  }

  // MQ2
  if (now - lastMq2Read >= MQ2_INTERVAL) {
    lastMq2Read = now;
    didSomething = true;

    mq2 = readMQ2();

    bool warmedUp = (now >= MQ2_WARMUP_MS);

    // Hiệu chuẩn khi chưa có R0, hoặc có R0 nhưng thiếu nền ADC (bản cập nhật mới).
    if (warmedUp && (!r0Valid || gasAdcBaseline <= 0)) {
      Serial.println("[MQ2] Cảm biến đã làm nóng, tiến hành tự động hiệu chuẩn...");
      calibrateR0();
      mq2 = readMQ2();
    }

    mq2Ready = warmedUp && r0Valid && gasAdcBaseline > 0;

    if (!mq2Ready) {
      gasAlarm = false;
    } else if (!mq2.valid) {
      Serial.println("[MQ2] Điện áp đầu ra không hợp lệ");
    } else {
      // So sánh trực tiếp trên giá trị RAW (ADC tuyệt đối chân AO) - đúng bằng
      // con số hiển thị trên Serial - KHÔNG so trên mức vượt nền, để "RAW 2500"
      // thực sự làm còi kêu.
      long gasAdcDelta = (long)mq2.raw - (long)gasAdcBaseline;

      if (!gasAlarm && mq2.raw >= GAS_ALARM_RAW_ON) {
        gasAlarm = true;
      } else if (gasAlarm && gasAdcDelta <= GAS_ADC_DELTA_OFF) {
        gasAlarm = false;
      }

      // Xì gas ngắn làm ppm nhảy vọt nhưng chưa đủ để kêu còi: gửi telemetry
      // sớm ngay khi phát hiện để luật tự động phía server kịp nhận và kích hoạt.
      if (fabsf(mq2.lpg - lastTelemetryGasPpm) >= GAS_TELEMETRY_JUMP_PPM) {
        forceTelemetry = true;
      }
    }
  }

  if (!didSomething) return;

  alarmState = temperatureAlarm || gasAlarm;

  updateOutputs();

  if (
    previousAlarmState != alarmState ||
    previousTemperatureAlarm != temperatureAlarm ||
    previousGasAlarm != gasAlarm
  ) {
    Serial.println("[CẢNH BÁO] Trạng thái cảnh báo vừa thay đổi");

    if (gasAlarm && !previousGasAlarm) {
      forceTelemetry = true;
    }

    if (mqttClient.connected()) {
      publishStatus();
    }
  }

  if (
    now - lastSerialPrint >=
    SERIAL_PRINT_INTERVAL
  ) {
    lastSerialPrint = now;

    Serial.printf(
      "[CẢM BIẾN] Nhiệt độ: %.2f °C | Độ ẩm: %.2f %%\n",
      currentTemperature,
      currentHumidity
    );

    Serial.printf(
      "[KHÍ GAS] Gas: %.0f ppm | Khói: %.0f ppm | "
      "RAW: %d | V(GPIO): %.3f V | V(AO): %.2f V | "
      "Rs: %.2f kOhm | R0: %.2f kOhm | Tỉ lệ R/R0: %.2f | "
      "Nền ADC: %d | ΔADC: %ld (còi bật khi RAW >= %d, tắt khi ΔADC <= %d) | "
      "Trạng thái: %s%s\n",
      mq2.lpg,
      mq2.smoke,
      mq2.raw,
      mq2.vGpio,
      mq2.vAO,
      mq2.rs,
      R0,
      mq2.ratio,
      gasAdcBaseline,
      (long)mq2.raw - (long)gasAdcBaseline,
      GAS_ALARM_RAW_ON,
      GAS_ADC_DELTA_OFF,
      mq2Ready ? "Sẵn sàng" : "Đang làm nóng / Chưa hiệu chuẩn",
      mq2.valid ? "" : " | Điện áp không hợp lệ"
    );

    Serial.printf(
      "[CẢNH BÁO] Gas: %s | Nhiệt độ: %s | Tổng thể: %s\n",
      gasAlarm ? "ĐANG CẢNH BÁO" : "BÌNH THƯỜNG",
      temperatureAlarm ? "ĐANG CẢNH BÁO" : "BÌNH THƯỜNG",
      alarmState ? "ĐANG CẢNH BÁO" : "BÌNH THƯỜNG"
    );
  }
}

// =====================================================
// 19. WIFI MANAGEMENT
// =====================================================

void startWiFiAttempt(int index) {
  if (index < 0 || index >= WIFI_NETWORK_COUNT) {
    index = 0;
  }

  WiFiNetwork network = wifiNetworks[index];

  Serial.printf(
    "[WIFI] Đang thử kết nối mạng %d/%d: %s\n",
    index + 1,
    WIFI_NETWORK_COUNT,
    network.name
  );

  WiFi.disconnect(false, false);

  wifiAttemptIndex = index;
  wifiAttemptStarted = millis();
  wifiAttemptInProgress = true;

  WiFi.begin(network.ssid, network.password);
}

void switchToNextWiFi() {
  Serial.println("[WIFI] Đang chuyển sang mạng Wi-Fi khác...");

  if (mqttClient.connected()) {
    mqttClient.disconnect();
  }

  mqttConsecutiveFailures = 0;

  int nextIndex = 0;

  if (currentWiFiIndex >= 0) {
    nextIndex =
      (currentWiFiIndex + 1) % WIFI_NETWORK_COUNT;
  } else if (wifiAttemptIndex >= 0) {
    nextIndex =
      (wifiAttemptIndex + 1) % WIFI_NETWORK_COUNT;
  }

  currentWiFiIndex = -1;
  wifiCycleWaiting = false;

  nextWiFiIndex = nextIndex;

  startWiFiAttempt(nextWiFiIndex);
}

void connectWiFi() {
  unsigned long now = millis();

  if (WiFi.status() == WL_CONNECTED) {
    if (wifiAttemptInProgress) {
      currentWiFiIndex = wifiAttemptIndex;

      wifiAttemptInProgress = false;
      wifiCycleWaiting = false;

      Serial.println("[WIFI] Kết nối Wi-Fi thành công!");
      Serial.print("Tên mạng: ");
      Serial.println(WiFi.SSID());
      Serial.print("Địa chỉ IP: ");
      Serial.println(WiFi.localIP());
    }

    return;
  }

  if (mqttClient.connected()) {
    mqttClient.disconnect();
  }

  if (
    !wifiAttemptInProgress &&
    !wifiCycleWaiting
  ) {
    if (currentWiFiIndex >= 0) {
      nextWiFiIndex =
        (currentWiFiIndex + 1) % WIFI_NETWORK_COUNT;
    } else {
      nextWiFiIndex = 0;
    }

    currentWiFiIndex = -1;
    startWiFiAttempt(nextWiFiIndex);
    return;
  }

  if (wifiAttemptInProgress) {
    if (
      now - wifiAttemptStarted >=
      WIFI_CONNECT_TIMEOUT
    ) {
      wifiAttemptInProgress = false;

      nextWiFiIndex = wifiAttemptIndex + 1;

      if (nextWiFiIndex >= WIFI_NETWORK_COUNT) {
        nextWiFiIndex = 0;

        wifiCycleWaiting = true;
        lastWiFiCycle = now;

        Serial.println("[WIFI] Tất cả mạng Wi-Fi đều thất bại, sẽ thử lại sau");
      } else {
        startWiFiAttempt(nextWiFiIndex);
      }
    }

    return;
  }

  if (wifiCycleWaiting) {
    if (
      now - lastWiFiCycle >=
      WIFI_RETRY_INTERVAL
    ) {
      wifiCycleWaiting = false;
      startWiFiAttempt(0);
    }
  }
}

// =====================================================
// 20. CONNECT MQTT
// =====================================================

void connectMQTT() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (mqttClient.connected()) return;

  unsigned long now = millis();

  if (
    now - lastMQTTAttempt <
    MQTT_RETRY_INTERVAL
  ) {
    return;
  }

  lastMQTTAttempt = now;

  Serial.println("[MQTT] Đang kết nối tới broker...");

  StaticJsonDocument<192> willDoc;

  willDoc["deviceCode"] = DEVICE_CODE;
  willDoc["token"] = deviceToken;
  willDoc["status"] = "offline";
  willDoc["online"] = false;

  char willMessage[192];

  serializeJson(
    willDoc,
    willMessage,
    sizeof(willMessage)
  );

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
    mqttConsecutiveFailures = 0;

    Serial.println("[MQTT] Đã kết nối broker thành công!");

    mqttClient.subscribe(
      commandTopic.c_str(),
      1
    );

    publishStatus();
    lastStatus = millis();
  } else {
    Serial.printf(
      "[MQTT] Kết nối broker thất bại, mã lỗi = %d\n",
      mqttClient.state()
    );

    mqttConsecutiveFailures++;

    if (
      mqttConsecutiveFailures >=
      MQTT_FAILOVER_LIMIT
    ) {
      switchToNextWiFi();
    }
  }
}

// =====================================================
// 21. SERIAL COMMANDS
// =====================================================

void handleSerialCommands() {
  while (Serial.available()) {
    char c = Serial.read();

    if (c == 'c' || c == 'C') {
      if (millis() < MQ2_WARMUP_MS) {
        Serial.println("[MQ2] Cảm biến đang làm nóng, vui lòng chờ thêm");
      } else {
        calibrateR0();
      }
    } else if (c == 'r' || c == 'R') {
      Serial.printf(
        "[MQ2] Giá trị R0 hiện tại = %.2f kOhm (%s)\n",
        R0,
        r0Valid ? "đã hiệu chuẩn" : "chưa hiệu chuẩn"
      );
    } else if (c == 'x' || c == 'X') {
      prefs.remove("r0");
      prefs.remove("adcBase");
      r0Valid = false;
      gasAdcBaseline = 0;

      Serial.println("[MQ2] Đã xóa giá trị R0 và nền ADC đã lưu");
    }
  }
}

// =====================================================
// 22. SETUP
// =====================================================

void setup() {
  Serial.begin(115200);
  delay(500);

  Serial.println();
  Serial.println("==================================");
  Serial.println("   THIẾT BỊ ENV-01 - ESP32 SMART HOME");
  Serial.println("   Giám sát nhiệt độ, độ ẩm, gas, khói");
  Serial.println("==================================");

  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(MQ2_PIN, INPUT);
  pinMode(POWER_LED_PIN, OUTPUT);

  digitalWrite(POWER_LED_PIN, HIGH);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(LED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  buzzerState = false;

  analogReadResolution(12);
  analogSetPinAttenuation(MQ2_PIN, ADC_11db);

  setFan(false);

  dht.begin();

  prefs.begin("mq2", false);

  float savedR0 = prefs.getFloat("r0", 0.0f);

  if (
    savedR0 > 0.5f &&
    savedR0 < 500.0f
  ) {
    R0 = savedR0;
    r0Valid = true;

    Serial.printf(
      "[MQ2] Đã nạp giá trị R0 đã lưu = %.2f kOhm\n",
      R0
    );
  } else {
    Serial.println("[MQ2] Chưa có giá trị R0 nào được lưu");
  }

  gasAdcBaseline = prefs.getInt("adcBase", 0);

  if (gasAdcBaseline > 0) {
    Serial.printf(
      "[MQ2] Đã nạp nền ADC chân AO đã lưu = %d\n",
      gasAdcBaseline
    );
  }

  Serial.printf(
    "[MQ2] Cấu hình: Vcc=%.2f V | RL=%.1f kOhm | "
    "Cầu phân áp=%.0f/%.0f kOhm | RL hiệu dụng=%.2f kOhm\n",
    MQ2_VCC,
    MQ2_RL_KOHM,
    DIV_R_TOP,
    DIV_R_BOT,
    MQ2_RL_EFF
  );

  // Buzzer startup test
  digitalWrite(BUZZER_PIN, HIGH);
  delay(500);
  digitalWrite(BUZZER_PIN, LOW);

  telemetryTopic =
    String(TOPIC_ROOT) +
    "/devices/" +
    DEVICE_CODE +
    "/telemetry";

  statusTopic =
    String(TOPIC_ROOT) +
    "/devices/" +
    DEVICE_CODE +
    "/status";

  commandTopic =
    String(TOPIC_ROOT) +
    "/devices/" +
    DEVICE_CODE +
    "/commands";

  ackTopic =
    String(TOPIC_ROOT) +
    "/devices/" +
    DEVICE_CODE +
    "/acks";

  // Prototype only: TLS certificate not verified
  secureClient.setInsecure();

  mqttClient.setServer(
    MQTT_HOST,
    MQTT_PORT
  );

  mqttClient.setCallback(mqttCallback);
  mqttClient.setKeepAlive(30);
  mqttClient.setSocketTimeout(5);
  mqttClient.setBufferSize(1024);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);
  WiFi.persistent(false);

  Serial.println("[WIFI] Đã bật chế độ tự động chuyển mạng dự phòng");

  startWiFiAttempt(0);
}

// =====================================================
// 23. MAIN LOOP
// =====================================================

void loop() {
  handleSerialCommands();

  connectWiFi();

  if (WiFi.status() == WL_CONNECTED) {
    connectMQTT();
  }

  readSensors();

  if (mqttClient.connected()) {
    mqttClient.loop();

    unsigned long now = millis();

    if (
      forceTelemetry ||
      now - lastTelemetry >=
      TELEMETRY_INTERVAL
    ) {
      lastTelemetry = now;
      forceTelemetry = false;

      publishTelemetry();
    }

    if (
      now - lastStatus >=
      STATUS_INTERVAL
    ) {
      lastStatus = now;
      publishStatus();
    }
  }
}
