# IoT Device Monitoring System - Demo Data Guide

File này chứa tất cả dữ liệu mẫu để test các chức năng của hệ thống.

---

## 1. THIẾT BỊ MẪU (Devices)

### 1.1 Thiết bị cảm biến đa năng (Multi-Sensor)
```json
{
  "deviceCode": "MULTI-01",
  "name": "Cảm biến đa năng Phòng khách",
  "location": "Phòng khách",
  "description": "Cảm biến nhiệt độ, độ ẩm, ánh sáng",
  "deviceType": "sensor_node",
  "components": {
    "sensors": {
      "temperature": { "unit": "°C", "min": -10, "max": 80 },
      "humidity": { "unit": "%", "min": 0, "max": 100 },
      "light": { "unit": "lux", "min": 0, "max": 10000 }
    }
  },
  "isActive": true,
  "isOnline": true,
  "batteryLevel": 85,
  "powerStatus": "Battery"
}
```

### 1.2 Thiết bị cảm biến chất lượng không khí
```json
{
  "deviceCode": "AIR-01",
  "name": "Cảm biến không khí Phòng ngủ",
  "location": "Phòng ngủ",
  "description": "Đo PM2.5, CO2, TVOC",
  "deviceType": "sensor_node",
  "components": {
    "sensors": {
      "pm25": { "unit": "μg/m³", "min": 0, "max": 500 },
      "co2": { "unit": "ppm", "min": 400, "max": 5000 },
      "tvoc": { "unit": "ppb", "min": 0, "max": 10000 }
    }
  },
  "isActive": true,
  "isOnline": true,
  "batteryLevel": 72,
  "powerStatus": "AC"
}
```

### 1.3 Thiết bị điều khiển đèn (Actuator)
```json
{
  "deviceCode": "LIGHT-01",
  "name": "Đèn thông minh Phòng khách",
  "location": "Phòng khách",
  "description": "Đèn LED điều khiển on/off và độ sáng",
  "deviceType": "actuator",
  "components": {
    "actuators": [
      { "channel": "relay1", "type": "relay", "label": "Đèn chính" },
      { "channel": "pwm1", "type": "pwm", "label": "Độ sáng" }
    ]
  },
  "isActive": true,
  "isOnline": true,
  "powerStatus": "AC"
}
```

### 1.4 Thiết bị điều hòa (HVAC)
```json
{
  "deviceCode": "HVAC-01",
  "name": "Điều hòa Phòng ngủ chính",
  "location": "Phòng ngủ chính",
  "description": "Điều hòa inverter điều khiển nhiệt độ",
  "deviceType": "actuator",
  "components": {
    "actuators": [
      { "channel": "power", "type": "relay", "label": "Nguồn" },
      { "channel": "mode", "type": "select", "label": "Chế độ", "options": ["cool", "heat", "fan", "dry", "auto"] },
      { "channel": "temp", "type": "range", "label": "Nhiệt độ", "min": 16, "max": 30 }
    ]
  },
  "isActive": true,
  "isOnline": false,
  "powerStatus": "AC"
}
```

### 1.5 Thiết bị cảm biến khí gas/khói (Safety)
```json
{
  "deviceCode": "SAFETY-01",
  "name": "Cảm biến an toàn Bếp",
  "location": "Nhà bếp",
  "description": "Phát hiện khí gas và khói",
  "deviceType": "sensor_node",
  "components": {
    "sensors": {
      "gas": { "unit": "ppm", "min": 0, "max": 1000 },
      "smoke": { "unit": "ppm", "min": 0, "max": 1000 }
    }
  },
  "isActive": true,
  "isOnline": true,
  "batteryLevel": 100,
  "powerStatus": "AC"
}
```

### 1.6 Thiết bị INACTIVE (để test)
```json
{
  "deviceCode": "INACTIVE-01",
  "name": "Thiết bị test INACTIVE",
  "location": "Kho",
  "description": "Thiết bị để test chức năng tắt/bật",
  "deviceType": "sensor_node",
  "components": {
    "sensors": {
      "temperature": { "unit": "°C" }
    }
  },
  "isActive": false,
  "isOnline": false,
  "batteryLevel": 45
}
```

---

## 2. DỮ LIỆU TELEMETRY MẪU

### 2.1 Dữ liệu bình thường (Normal)
```json
{
  "deviceCode": "MULTI-01",
  "timestamp": "2026-04-20T13:00:00Z",
  "temperature": 25.5,
  "humidity": 55.0,
  "light": 450
}
```

### 2.2 Dữ liệu cảnh báo WARNING (nhiệt độ cao)
```json
{
  "deviceCode": "MULTI-01",
  "timestamp": "2026-04-20T13:05:00Z",
  "temperature": 52.0,
  "humidity": 45.0,
  "light": 400
}
```

### 2.3 Dữ liệu cảnh báo CRITICAL (nhiệt độ rất cao)
```json
{
  "deviceCode": "MULTI-01",
  "timestamp": "2026-04-20T13:10:00Z",
  "temperature": 75.0,
  "humidity": 30.0,
  "light": 380
}
```

### 2.4 Dữ liệu cảnh báo khí gas
```json
{
  "deviceCode": "SAFETY-01",
  "timestamp": "2026-04-20T13:15:00Z",
  "gas": 150.0,
  "smoke": 5.0
}
```

### 2.5 Dữ liệu cảnh báo khói CRITICAL
```json
{
  "deviceCode": "SAFETY-01",
  "timestamp": "2026-04-20T13:20:00Z",
  "gas": 80.0,
  "smoke": 65.0
}
```

### 2.6 Dữ liệu độ ẩm thấp (cảnh báo)
```json
{
  "deviceCode": "MULTI-01",
  "timestamp": "2026-04-20T13:25:00Z",
  "temperature": 22.0,
  "humidity": 15.0,
  "light": 500
}
```

---

## 3. LỊCH TRÌNH MẪU (Schedules)

### 3.1 Bật đèn hàng ngày lúc 6h sáng
```json
{
  "name": "Bật đèn sáng",
  "cronExpression": "0 6 * * *",
  "actionDeviceId": 3,
  "actionPayload": {
    "action": "setOutput",
    "channel": "relay1",
    "state": "ON"
  },
  "isActive": true
}
```

### 3.2 Tắt đèn hàng ngày lúc 10h tối
```json
{
  "name": "Tắt đèn tối",
  "cronExpression": "0 22 * * *",
  "actionDeviceId": 3,
  "actionPayload": {
    "action": "setOutput",
    "channel": "relay1",
    "state": "OFF"
  },
  "isActive": true
}
```

### 3.3 Bật điều hòa vào cuối tuần
```json
{
  "name": "Bật điều hòa cuối tuần",
  "cronExpression": "0 9 * * 0,6",
  "actionDeviceId": 4,
  "actionPayload": {
    "action": "setTemperature",
    "temperature": 24,
    "mode": "cool"
  },
  "isActive": true
}
```

### 3.4 Tắt tất cả thiết bị lúc nửa đêm (Emergency)
```json
{
  "name": "Tắt tất cả thiết bị đêm",
  "cronExpression": "0 0 * * *",
  "actionDeviceId": 1,
  "actionPayload": {
    "action": "emergencyStop"
  },
  "isActive": false
}
```

---

## 4. LUẬT TỰ ĐỘNG HÓA MẪU (Automation Rules)

### 4.1 Tự động bật đèn khi trời tối (light < 100 lux)
```json
{
  "name": "Tự động bật đèn khi tối",
  "triggerDeviceId": 1,
  "triggerDataType": "light",
  "conditionOp": "<",
  "threshold": 100,
  "actionDeviceId": 3,
  "actionPayload": {
    "action": "setOutput",
    "channel": "relay1",
    "state": "ON"
  },
  "isActive": true
}
```

### 4.2 Tự động tắt đèn khi sáng (light > 500 lux)
```json
{
  "name": "Tự động tắt đèn khi sáng",
  "triggerDeviceId": 1,
  "triggerDataType": "light",
  "conditionOp": ">",
  "threshold": 500,
  "actionDeviceId": 3,
  "actionPayload": {
    "action": "setOutput",
    "channel": "relay1",
    "state": "OFF"
  },
  "isActive": true
}
```

### 4.3 Bật điều hòa khi nhiệt độ cao (> 30°C)
```json
{
  "name": "Bật điều hòa khi nóng",
  "triggerDeviceId": 1,
  "triggerDataType": "temperature",
  "conditionOp": ">",
  "threshold": 30,
  "actionDeviceId": 4,
  "actionPayload": {
    "action": "setTemperature",
    "temperature": 24,
    "mode": "cool"
  },
  "isActive": true
}
```

### 4.4 Tắt điều hòa khi mát (< 24°C)
```json
{
  "name": "Tắt điều hòa khi mát",
  "triggerDeviceId": 1,
  "triggerDataType": "temperature",
  "conditionOp": "<",
  "threshold": 24,
  "actionDeviceId": 4,
  "actionPayload": {
    "action": "setOutput",
    "channel": "power",
    "state": "OFF"
  },
  "isActive": true
}
```

### 4.5 Cảnh báo khẩn cấp khi phát hiện khí gas
```json
{
  "name": "Cảnh báo khí gas - Mở quạt thông gió",
  "triggerDeviceId": 5,
  "triggerDataType": "gas",
  "conditionOp": ">",
  "threshold": 100,
  "actionDeviceId": 6,
  "actionPayload": {
    "action": "setOutput",
    "channel": "relay1",
    "state": "ON"
  },
  "isActive": true
}
```

---

## 5. CẢNH BÁO MẪU (Alert Rules)

### 5.1 Cảnh báo nhiệt độ (mặc định trong hệ thống)
```javascript
// Nhiệt độ >= 50°C -> WARNING
temperature >= 50  // severity: warning, cooldown: 300s

// Nhiệt độ >= 70°C -> CRITICAL
temperature >= 70  // severity: critical, cooldown: 300s
```

### 5.2 Cảnh báo độ ẩm
```javascript
// Độ ẩm >= 80% -> WARNING (mốc, ẩm)
humidity >= 80     // severity: warning, cooldown: 300s

// Độ ẩm <= 20% -> WARNING (khô)
humidity <= 20     // severity: warning, cooldown: 300s
```

### 5.3 Cảnh báo khí gas/khói
```javascript
// Gas >= 100 ppm -> WARNING
gas >= 100         // severity: warning, cooldown: 300s

// Gas >= 200 ppm -> CRITICAL
gas >= 200         // severity: critical, cooldown: 300s

// Smoke >= 30 ppm -> WARNING
smoke >= 30        // severity: warning, cooldown: 300s

// Smoke >= 60 ppm -> CRITICAL
smoke >= 60        // severity: critical, cooldown: 300s
```

### 5.4 Cảnh báo áp suất
```javascript
// Pressure >= 120 kPa -> WARNING
pressure >= 120    // severity: warning, cooldown: 300s

// Pressure <= 80 kPa -> WARNING
pressure <= 80     // severity: warning, cooldown: 300s
```

### 5.5 Cảnh báo ánh sáng (custom)
```javascript
// Light > 800 lux -> WARNING (quá sáng)
light > 800        // severity: warning, cooldown: 600s

// Light < 50 lux -> INFO (tối)
light < 50         // severity: info, cooldown: 600s
```

---

## 6. FIRMWARE MẪU

### 6.1 ESP32 Multi-Sensor
```cpp
// File: firmware/ESP32_MultiSensor.ino
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

// Config
const char* DEVICE_CODE = "MULTI-01";
const char* WIFI_SSID = "YourWiFi";
const char* WIFI_PASS = "YourPass";
const char* MQTT_SERVER = "192.168.1.100";
const int MQTT_PORT = 1883;

// Sensors
DHT dht(4, DHT22);  // Pin 4

void setup() {
  Serial.begin(115200);
  dht.begin();
  connectWiFi();
  connectMQTT();
}

void loop() {
  if (!mqttClient.connected()) connectMQTT();
  mqttClient.loop();
  
  // Read sensors
  float temp = dht.readTemperature();
  float hum = dht.readHumidity();
  int light = analogRead(A0);  // LDR
  
  // Publish telemetry
  String payload = "{";
  payload += "\"deviceCode\":\"" + String(DEVICE_CODE) + "\",";
  payload += "\"timestamp\":\"" + getISOString() + "\",";
  payload += "\"temperature\":" + String(temp) + ",";
  payload += "\"humidity\":" + String(hum) + ",";
  payload += "\"light\":" + String(light);
  payload += "}";
  
  mqttClient.publish("iot-monitor/devices/MULTI-01/telemetry", payload.c_str());
  
  delay(5000);  // Send every 5s
}
```

### 6.2 ESP32 Actuator (Đèn)
```cpp
// File: firmware/ESP32_Actuator.ino
#include <WiFi.h>
#include <PubSubClient.h>

const char* DEVICE_CODE = "LIGHT-01";
const char* TOPIC_COMMANDS = "iot-monitor/devices/LIGHT-01/commands";
const char* TOPIC_ACKS = "iot-monitor/devices/LIGHT-01/acks";

const int RELAY_PIN = 12;
const int PWM_PIN = 13;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  ledcAttachPin(PWM_PIN, 0);
  ledcSetup(0, 5000, 8);
  
  connectMQTT();
  mqttClient.subscribe(TOPIC_COMMANDS);
}

void onCommand(char* topic, byte* payload, unsigned int length) {
  // Parse JSON command
  // {"action":"setOutput", "payload":{"channel":"relay1", "state":"ON"}}
  // {"action":"setPWM", "payload":{"channel":"pwm1", "value":128}}
  
  // Process and send ack
  String ack = "{\"commandId\":\"xxx\",\"status\":\"ok\",\"state\":\"ON\"}";
  mqttClient.publish(TOPIC_ACKS, ack.c_str());
}

void loop() {
  mqttClient.loop();
}
```

### 6.3 Arduino Air Quality
```cpp
// File: firmware/Arduino_AirQuality.ino
#include <SoftwareSerial.h>
#include <PMS.h>

SoftwareSerial pmsSerial(10, 11);  // RX, TX
PMS pms(pmsSerial);
PMS::DATA data;

void setup() {
  Serial.begin(9600);
  pmsSerial.begin(9600);
  pms.passiveMode();
}

void loop() {
  pms.wakeUp();
  delay(10000);  // Wait for stable reading
  
  if (pms.read(data)) {
    Serial.print("PM2.5: ");
    Serial.println(data.PM_AE_UG_2_5);
    // Send to MQTT via ESP gateway
  }
  
  pms.sleep();
  delay(60000);  // Read every minute
}
```

---

## 7. CÁC CASE TEST

### 7.1 Test CRUD Thiết bị

| Test Case | Input | Expected Output |
|-----------|-------|-----------------|
| Tạo thiết bị hợp lệ | `deviceCode: "TEST-01"`, `name: "Test Device"` | Success, device created |
| Tạo thiết bị trùng code | `deviceCode: "TEST-01"` | Error: "device_code must be unique" |
| Tạo thiết bị thiếu name | `deviceCode: "TEST-02"` | Error: "name cannot be null" |
| Cập nhật thiết bị | Update name | Success, name updated |
| Xóa thiết bị | Delete device ID | Success, device removed |

### 7.2 Test Telemetry & Alerts

| Test Case | Telemetry Data | Expected Alert |
|-----------|---------------|----------------|
| Nhiệt độ bình thường | `temperature: 25` | No alert |
| Nhiệt độ WARNING | `temperature: 52` | WARNING alert |
| Nhiệt độ CRITICAL | `temperature: 75` | CRITICAL alert |
| Cooldown test | `temperature: 75` x2 trong 1 phút | 1 alert only |
| Device INACTIVE | `temperature: 75` from INACTIVE-01 | No alert |
| Độ ẩm thấp | `humidity: 15` | WARNING alert |
| Gas nguy hiểm | `gas: 150` | WARNING alert |
| Khói nguy hiểm | `smoke: 65` | CRITICAL alert |

### 7.3 Test Automation Rules

| Test Case | Trigger | Expected Action |
|-----------|---------|-----------------|
| Rule active + condition match | `light: 50` | LIGHT-01 ON |
| Rule inactive | `light: 50` (rule disabled) | No action |
| Wrong device | Data from other device | No action |
| Condition not match | `light: 300` | No action |

### 7.4 Test Schedules

| Test Case | Schedule | Expected |
|-----------|----------|----------|
| Schedule active | Cron: `* * * * *` | Execute every minute |
| Schedule inactive | `isActive: false` | No execution |
| Invalid cron | `invalid_cron` | Error on creation |

### 7.5 Test Device Control

| Test Case | Command | Expected |
|-----------|---------|----------|
| Bật relay | `{"action":"setOutput", "channel":"relay1", "state":"ON"}` | Relay ON |
| Tắt relay | `{"action":"setOutput", "channel":"relay1", "state":"OFF"}` | Relay OFF |
| Set PWM | `{"action":"setPWM", "channel":"pwm1", "value":128}` | PWM 50% |
| Device offline | Command to offline device | Queue command |
| Invalid channel | `channel: "invalid"` | Error |

### 7.6 Test Telegram Notifications

| Test Case | Condition | Expected Telegram |
|-----------|-----------|-------------------|
| Telegram enabled + alert | CRITICAL alert | Message sent |
| Telegram disabled | Any alert | No message |
| Wrong chat_id | - | Error log |
| Cooldown active | Same alert within cooldown | No duplicate |

### 7.7 Test MQTT Communication

| Test Case | Topic | Payload | Expected |
|-----------|-------|---------|----------|
| Status publish | `iot-monitor/devices/+/status` | `{"status":"online"}` | Device online |
| Telemetry | `iot-monitor/devices/+/telemetry` | Sensor data | Alert check |
| Command | `iot-monitor/devices/+/commands` | Command JSON | Device receives |
| Ack | `iot-monitor/devices/+/acks` | `{"commandId":"x"}` | Command confirmed |

---

## 8. API ENDPOINTS TEST

### 8.1 Auth
```bash
# Login
POST /api/auth/login
Body: { "email": "admin@example.com", "password": "password" }

# Register
POST /api/auth/register
Body: { "email": "user@example.com", "password": "password", "name": "User" }
```

### 8.2 Devices
```bash
# Get all devices
GET /api/devices

# Get device by ID
GET /api/devices/1

# Create device
POST /api/devices
Body: { "deviceCode": "NEW-01", "name": "New Device", "location": "Room 1" }

# Update device
PUT /api/devices/1
Body: { "name": "Updated Name" }

# Delete device
DELETE /api/devices/1

# Control device
POST /api/devices/1/control
Body: { "action": "setOutput", "payload": { "channel": "relay1", "state": "ON" } }

# Toggle active
POST /api/devices/1/toggle-active

# Toggle connection
POST /api/devices/1/toggle-connection
Body: { "connect": true }
```

### 8.3 Alerts
```bash
# Get alerts
GET /api/alerts

# Acknowledge alert
PUT /api/alerts/1/ack
Body: { "note": "Đã xử lý" }

# Resolve alert
PUT /api/alerts/1/resolve
Body: { "note": "Hoàn thành" }
```

### 8.4 Sensor Data
```bash
# Get sensor data
GET /api/sensor-data?deviceId=1&dataType=temperature&limit=100

# Get latest
GET /api/sensor-data/1/latest
```

### 8.5 Rules & Schedules
```bash
# Create rule
POST /api/rules
Body: { "name": "Test Rule", "triggerDeviceId": 1, "triggerDataType": "temperature", "conditionOp": ">", "threshold": 30, "actionDeviceId": 2, "actionPayload": {...} }

# Create schedule
POST /api/schedules
Body: { "name": "Test Schedule", "cronExpression": "0 8 * * *", "actionDeviceId": 1, "actionPayload": {...} }
```

### 8.6 Settings
```bash
# Get settings
GET /api/settings

# Update settings
PUT /api/settings
Body: { "telegramEnabled": true, "telegramBotToken": "xxx", "telegramChatId": "xxx" }

# Test Telegram
POST /api/test-telegram
Body: { "deviceId": 1, "sensorType": "temperature" }
```

---

## 9. DỮ LIỆU SEED (Database Seed)

Chạy file `scripts/seed.js` hoặc SQL:

```sql
-- Users
INSERT INTO users (email, password, name, role, is_active) VALUES
('admin@example.com', '$2b$10$...', 'Admin', 'admin', true),
('operator@example.com', '$2b$10$...', 'Operator', 'operator', true);

-- Devices
INSERT INTO devices (device_code, name, location, device_type, is_online, is_active) VALUES
('MULTI-01', 'Cảm biến đa năng', 'Phòng khách', 'sensor_node', true, true),
('AIR-01', 'Cảm biến không khí', 'Phòng ngủ', 'sensor_node', true, true),
('LIGHT-01', 'Đèn thông minh', 'Phòng khách', 'actuator', true, true),
('HVAC-01', 'Điều hòa', 'Phòng ngủ', 'actuator', false, true),
('SAFETY-01', 'Cảm biến an toàn', 'Bếp', 'sensor_node', true, true);

-- Sample sensor data
INSERT INTO sensor_data (device_id, data_type, data_value, unit, received_at) VALUES
(1, 'temperature', 25.5, '°C', NOW()),
(1, 'humidity', 55.0, '%', NOW()),
(1, 'light', 450, 'lux', NOW()),
(5, 'gas', 0, 'ppm', NOW()),
(5, 'smoke', 0, 'ppm', NOW());
```

---

## 10. QUICK TEST CHECKLIST

### Pre-test Setup
- [ ] Database đã tạo và migrate
- [ ] MQTT broker đang chạy
- [ ] Backend server đã start
- [ ] Frontend đã build và chạy
- [ ] Simulator đã cấu hình (nếu dùng)

### Basic Tests
- [ ] Login thành công
- [ ] Dashboard hiển thị số liệu
- [ ] Danh sách thiết bị load đúng
- [ ] Thêm thiết bị mới
- [ ] Cập nhật thiết bị
- [ ] Toggle active/inactive
- [ ] Toggle online/offline

### Advanced Tests
- [ ] Gửi telemetry từ simulator
- [ ] Nhận cảnh báo đúng ngưỡng
- [ ] Telegram notification gửi đúng
- [ ] Tạo và chạy schedule
- [ ] Tạo và trigger automation rule
- [ ] Điều khiển thiết bị (on/off)
- [ ] Xem lịch sử cảnh báo

---

**Note:** Cập nhật file này khi có thay đổi logic hoặc thêm tính năng mới.
