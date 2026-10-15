# 📘 Tổng Quan Hệ Thống IoT Device Monitoring

> **Tài liệu này giải thích chi tiết cách hệ thống hoạt động**, từ cấu hình thiết bị IoT, cách thiết bị gửi message đến server, và server xử lý dữ liệu như thế nào.

---

## 📋 Mục Lục

1. [Kiến Trúc Tổng Quan](#1-kiến-trúc-tổng-quan)
2. [Luồng Dữ Liệu Chính](#2-luồng-dữ-liệu-chính)
3. [Các File và Chức Năng](#3-các-file-và-chức-năng)
4. [Dữ Liệu Biểu Đồ Do Đâu Cung Cấp](#4-dữ-liệu-biểu-đồ-do-đâu-cung-cấp)
5. [Chạy seed.js Thiết Bị Hoạt Động Thế Nào](#5-chạy-seedjs-thiết-bị-hoạt-động-thế-nào)
6. [Điểm Khác Biệt: Wokwi vs Dữ Liệu Mẫu](#6-điểm-khác-biệt-wokwi-vs-dữ-liệu-mẫu)
7. [Cấu Hình Thiết Bị IoT](#7-cấu-hình-thiết-bị-iot)
8. [MQTT Message Protocol](#8-mqtt-message-protocol)
9. [Tự Động Hóa & Cảnh Báo](#9-tự-động-hóa--cảnh-báo)

---

## 1. Kiến Trúc Tổng Quan

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              HỆ THỐNG IOT                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   ┌──────────────┐      ┌──────────────┐      ┌──────────────┐              │
│   │   Thiết Bị   │      │   Thiết Bị   │      │   Thiết Bị   │              │
│   │   IoT        │      │   IoT        │      │   IoT        │              │
│   │  (ESP32)     │      │  (ESP32)     │      │  (ESP32)     │              │
│   └──────┬───────┘      └──────┬───────┘      └──────┬───────┘              │
│          │                     │                     │                       │
│          └─────────────────────┼─────────────────────┘                       │
│                                │                                           │
│          ┌─────────────────────▼─────────────────────┐                     │
│          │           MQTT Broker (EMQX Cloud)        │                     │
│          │    - Nhận telemetry từ thiết bị          │                     │
│          │    - Gửi commands đến thiết bị           │                     │
│          └─────────────────────┬─────────────────────┘                     │
│                                │                                           │
│   ┌────────────────────────────▼─────────────────────────────────────────┐│
│   │                         BACKEND (Node.js)                             ││
│   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ││
│   │  │ MQTT Service│  │Alert Service│  │Automation   │  │  WebSocket  │  ││
│   │  │             │  │             │  │ Service     │  │  Service    │  ││
│   │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  ││
│   │         └─────────────────┴─────────────────┴─────────────────┘      ││
│   │                              │                                       ││
│   │                    ┌─────────▼─────────┐                            ││
│   │                    │        MySQL      │                            ││
│   │                    │   (Database)      │                            ││
│   │                    └─────────┬─────────┘                            ││
│   │                              │                                       ││
│   │  ┌───────────────────────────▼─────────────────────────────────────┐  ││
│   │  │                    REST API (Express)                          │  ││
│   │  │  - /api/devices    - /api/alerts    - /api/schedules          │  ││
│   │  │  - /api/rules      - /api/settings   - /api/auth               │  ││
│   │  └────────────────────────────────────────────────────────────────┘  ││
│   └──────────────────────────────────────────────────────────────────────┘│
│                                    │                                      │
│   ┌────────────────────────────────▼──────────────────────────────────┐  │
│   │                        FRONTEND (Vue 3)                          │  │
│   │  - Dashboard: Hiển thị dữ liệu real-time                        │  │
│   │  - Control Center: Điều khiển thiết bị                          │  │
│   │  - History: Xem dữ liệu quá khứ                                │  │
│   │  - Alerts: Quản lý cảnh báo                                    │  │
│   └──────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Luồng Dữ Liệu Chính

### 2.1. Gửi Dữ Liệu từ Thiết Bị → Server

```
[ESP32/Cảm biến] ──MQTT──> [MQTT Broker] ──> [Backend mqttService.js]
                                                       │
                                                       ▼
                                              [Lưu vào Database]
                                                       │
                                                       ▼
                                              [WebSocket emit] 
                                                       │
                                                       ▼
                                              [Frontend Dashboard cập nhật]
```

### 2.2. Điều Khiển từ Frontend → Thiết Bị

```
[User click bật đèn] ──API──> [Backend deviceController.js]
                                    │
                                    ▼
                           [mqttService.js publish]
                                    │
                                    ▼
                           [MQTT Broker]
                                    │
                                    ▼
                           [ESP32 nhận lệnh]
                                    │
                                    ▼
                           [Gửi ACK về server]
                                    │
                                    ▼
                           [Frontend hiển thị trạng thái]
```

---

## 3. Các File và Chức Năng

### 3.1. Backend (`/backend/`)

| File/Thư mục | Chức Năng | Giải Thích |
|--------------|-----------|------------|
| `server.js` | Khởi động server | Tạo HTTP server, kết nối database, khởi tạo MQTT, WebSocket, các service |
| `app.js` | Express app | Cấu hình middleware, đăng ký routes |
| `config/env.js` | Cấu hình môi trường | Đọc biến từ `.env`: database, MQTT, JWT, Telegram |

#### Controllers (`/backend/controllers/`)

| File | Chức Năng | API Endpoints |
|------|-----------|---------------|
| `authController.js` | Xác thực người dùng | POST /api/auth/login, /api/auth/register |
| `deviceController.js` | Quản lý thiết bị | GET/POST/PUT/DELETE /api/devices, /api/devices/:id/control |
| `alertController.js` | Quản lý cảnh báo | GET /api/alerts, PUT /api/alerts/:id/ack |
| `scheduleController.js` | Quản lý lịch trình | CRUD /api/schedules |
| `ruleController.js` | Quản lý luật tự động | CRUD /api/rules |
| `settingController.js` | Cài đặt hệ thống | GET/PUT /api/settings |
| `userController.js` | Quản lý người dùng | CRUD /api/users |

#### Services (`/backend/services/`)

| File | Chức Năng Chi Tiết |
|------|-------------------|
| `mqttService.js` | **Quan trọng nhất** - Kết nối MQTT broker, nhận message từ thiết bị, publish lệnh điều khiển. Xử lý 3 loại message: `status`, `telemetry`, `acks` |
| `alertService.js` | Kiểm tra ngưỡng cảnh báo, tạo alert khi dữ liệu vượt ngưỡng, gửi Telegram/Email |
| `automationService.js` | Thực thi luật tự động (rule): IF nhiệt độ > 30°C THEN bật quạt |
| `telegramService.js` | Gửi thông báo cảnh báo qua Telegram bot |
| `socketService.js` | WebSocket - gửi real-time updates đến frontend |
| `settingsService.js` | Cache và quản lý cài đặt (ngưỡng cảnh báo, Telegram, timeout) |
| `emailQueueService.js` | Hàng đợi gửi email, retry khi fail |
| `retentionPolicyService.js` | Xóa dữ liệu cũ theo chính sách lưu giữ |

#### Models (`/backend/models/`)

| File | Bảng Database | Mô Tả |
|------|---------------|-------|
| `index.js` | Database connection | Kết nối MySQL qua Sequelize |
| `user.js` | Users | Tài khoản, mật khẩu hash, role (admin/operator) |
| `device.js` | Devices | Thông tin thiết bị: deviceCode, name, location, components, status |
| `sensorData.js` | SensorData | Dữ liệu cảm biến: deviceId, dataType, dataValue, receivedAt |
| `alert.js` | Alerts | Cảnh báo: deviceId, severity, message, triggeredAt, resolvedAt |
| `rule.js` | Rules | Luật tự động: triggerDevice, condition, actionDevice, actionPayload |
| `schedule.js` | Schedules | Lịch trình: cronExpression, action, isActive |
| `setting.js` | Settings | Cài đặt: telegramEnabled, alertRules, commandTimeout |
| `deviceCommand.js` | DeviceCommands | Lịch sử lệnh: commandId, status (pending/sent/acked/timeout) |

### 3.2. Frontend (`/frontend/src/`)

| File/Thư mục | Chức Năng |
|--------------|-----------|
| `main.js` | Entry point, khởi tạo Vue app, Pinia, router |
| `router.js` | Định nghĩa routes: /dashboard, /devices, /control, ... |
| `App.vue` | Layout chính, sidebar, header |

#### Views (`/frontend/src/views/`)

| File | Chức Năng | Dữ Liệu Hiển Thị |
|------|-----------|-----------------|
| `DashboardView.vue` | Trang chủ | Tổng quan thiết bị, cảnh báo gần đây, biểu đồ nhanh |
| `DeviceMonitorView.vue` | `/devices/:id/monitor` | Biểu đồ cảm biến và thống kê min/max/trung bình của một thiết bị trong 1 hoặc 24 giờ |
| `DevicesView.vue` | Danh sách thiết bị | Tất cả thiết bị, trạng thái online/offline, bộ lọc |
| `ControlView.vue` | Điều khiển thiết bị | Bật/tắt, điều chỉnh độ sáng/tốc độ, chọn màu, timer | |
| `HistoryView.vue` | Quản lý cảnh báo | Danh sách cảnh báo, acknowledge, xem chi tiết |
| `SchedulesView.vue` | Lịch trình | Tạo/sửa/xóa lịch chạy tự động (cron) |
| `RulesView.vue` | Luật tự động | IF-THEN rules, ví dụ: IF nhiệt độ > 30 THEN bật quạt |
| `SettingsView.vue` | Cài đặt hệ thống | Ngưỡng cảnh báo, Telegram bot, email, giờ yên tĩnh |
| `UsersManagementView.vue` | Quản lý người dùng | Chỉ admin: tạo/sửa/xóa user, phân quyền |

#### Stores (`/frontend/src/stores/`)

| File | Chức Năng | API Gọi Đến |
|------|-----------|--------------|
| `auth.js` | Quản lý đăng nhập | POST /api/auth/login, lưu JWT token |
| `devices.js` | State của thiết bị | GET/PUT/DELETE /api/devices, WebSocket real-time |
| `alerts.js` | State của cảnh báo | GET /api/alerts, WebSocket alert:new |
| `users.js` | Quản lý users | CRUD /api/users (admin only) |
| `socket.js` | WebSocket connection | Kết nối socket.io, nhận events |

---

## 4. Dữ Liệu Biểu Đồ Do Đâu Cung Cấp

### 4.1. Biểu Đồ trong HistoryView.vue

```
HistoryView.vue
      │
      ├─> Gọi API: GET /api/devices/:id/history?dataType=temperature&limit=100
      │           ↑
      │           │
      │   deviceController.js
      │   └─> SensorData.findAll({ where: {deviceId, dataType}, order: receivedAt DESC })
      │
      └─> Vẽ biểu đồ bằng Chart.js
```

### 4.2. Real-time Chart (Dashboard)

```
mqttService.js nhận telemetry
      │
      ├─> Lưu vào SensorData (database)
      │
      ├─> emitEvent("telemetry:update", data)
      │           │
      │           ▼
      │   socketService.js emit đến frontend
      │           │
      │           ▼
      │   DashboardView.vue nhận qua WebSocket
      │           │
      │           ▼
      │   Cập nhật chart real-time
```

Chú giải biểu đồ hiển thị tên và mã thiết bị; chọn chú giải để mở trang giám sát thiết bị. Trang này lấy dữ liệu chuỗi thời gian từ `GET /api/sensor-data?deviceId=:id&hours=1|24` và thống kê chính xác trong cùng khoảng thời gian từ `GET /api/devices/:id/sensor-summary?hours=1|24`. Cả hai API đều yêu cầu đăng nhập và quyền xem thiết bị.

### 4.3. Các Loại Biểu Đồ

| Biểu Đồ | Nguồn Dữ Liệu | File Cung Cấp |
|---------|--------------|---------------|
| Line Chart (nhiệt độ theo thời gian) | `SensorData.dataValue` | `HistoryView.vue` + `sensorData.js` |
| Bar Chart (so sánh nhiều thiết bị) | `SensorData` aggregation | `HistoryView.vue` |
| Gauge (nhiệt độ hiện tại) | WebSocket `telemetry:update` | `DashboardView.vue` |
| Pie Chart (phân bố cảnh báo) | `Alerts` count by severity | `DashboardView.vue` |

---

## 5. Chạy seed.js Thiết Bị Hoạt Động Thế Nào

### 5.1. seed.js Làm Gì?

File `scripts/seed.js` tạo **dữ liệu mẫu ban đầu** để demo:

```javascript
// seed.js tạo:
1. Tài khoản: admin@email.com / admin123, user@email.com / user123
2. 7 thiết bị mẫu: SENSOR-01,02,03, ACT-01,02,03, GW-01
3. Nhóm thiết bị: Cảm biến môi trường, Cảm biến an toàn, ...
4. 4 Luật tự động: Bật đèn khi trời tối, Bật quạt khi nóng, ...
5. 4 Lịch trình: Tắt đèn 22h, Bật đèn 6h, ...
6. Cài đặt: Telegram, ngưỡng cảnh báo, command timeout
7. Dữ liệu cảm biến mẫu: 24 giờ dữ liệu ngẫu nhiên cho mỗi sensor
8. Cảnh báo mẫu: vài alert giả lập
```

### 5.2. Thiết Bị Sau Khi Seed

| DeviceCode | Loại | Chức Năng | Sensors/Actuators |
|------------|------|-----------|-------------------|
| SENSOR-01 | sensor | Phòng khách | nhiệt độ, độ ẩm, ánh sáng |
| SENSOR-02 | sensor | Phòng ngủ | nhiệt độ, độ ẩm, CO2 |
| SENSOR-03 | sensor | Nhà bếp | khói, gas, nhiệt độ |
| ACT-01 | actuator | Đèn phòng khách | đèn chính, đèn ambient, dimmer |
| ACT-02 | actuator | Quạt nhà bếp | quạt, tốc độ điều chỉnh |
| ACT-03 | actuator | Máy lạnh | nguồn, chế độ, nhiệt độ đặt |
| GW-01 | gateway | Trung tâm | nhiệt độ CPU |

### 5.3. ⚠️ Quan Trọng: seed.js KHÔNG Tạo Dữ Liệu Real-time

Sau khi chạy `npm run seed`:
- ✅ Thiết bị tồn tại trong database
- ✅ Có dữ liệu lịch sử 24 giờ (static)
- ❌ **Không tự động gửi dữ liệu mới**

Để có dữ liệu real-time, cần:
1. **Chạy simulator**: `npm run simulate` → Tạo dữ liệu ảo liên tục
2. **Hoặc dùng Wokwi**: Chạy mạch thật → Gửi telemetry thật

---

## 6. Điểm Khác Biệt: Wokwi vs Dữ Liệu Mẫu

### 6.1. So Sánh

| Đặc Điểm | Wokwi (Phần cứng mô phỏng) | seed.js + simulator.js |
|----------|---------------------------|----------------------|
| **Phần cứng** | ESP32 ảo, cảm biến ảo | Không có phần cứng |
| **MQTT** | Gửi message thật qua broker | Gửi message thật qua broker |
| **Firmware** | Code Arduino C++ chạy thật | Node.js giả lập behavior |
| **Tương tác** | Click đổi giá trị cảm biến | Random tự động |
| **Điều khiển** | Relay thật trong mạch | State ảo trong code |
| **Visual** | Xem sơ đồ mạch, LED sáng | Không có visual |
| **Độ thật** | Cao (giống production) | Trung bình (demo nhanh) |

### 6.2. Khi Nào Dùng Cái Nào?

**Dùng Wokwi khi:**
- Demo cho người không hiểu code
- Cần giải thích cách mạch hoạt động
- Giảng dạy, thuyết trình

**Dùng simulator.js khi:**
- Test nhanh không cần mở VS Code
- Tạo nhiều thiết bị ảo (15+ devices)
- CI/CD testing

### 6.3. Cấu Trúc Wokwi

```
wokwi/
├── MULTI-01/          # ESP32 + DHT22 + PIR + OLED
│   ├── diagram.json   # Sơ đồ mạch (Wokwi đọc)
│   ├── wokwi.toml     # Cấu hình Wokwi
│   └── MULTI-01.ino   # Firmware Arduino (compile → .bin)
├── AIR-01/            # ESP32 + MQ2 (khói/gas)
└── HVAC-01/           # ESP32 + Relay (điều khiển)
```

### 6.4. Cách Wokwi Gửi Data

```cpp
// MULTI-01.ino
void publishTelemetry() {
  StaticJsonDocument<256> doc;
  doc["deviceCode"] = "MULTI-01";
  doc["temperature"] = dht.readTemperature();
  doc["humidity"] = dht.readHumidity();
  doc["motion"] = digitalRead(PIR_PIN);
  doc["timestamp"] = getISO8601Time();
  
  String payload;
  serializeJson(doc, payload);
  
  // Gửi qua MQTT
  mqttClient.publish("iot/devices/MULTI-01/telemetry", payload);
}
```

---

## 7. Cấu Hình Thiết Bị IoT

### 7.1. Cấu Trúc Components

Mỗi thiết bị có `components` (lưu trong DB, dạng JSON):

```javascript
// Ví dụ: SENSOR-01
{
  sensors: [
    { id: 'temp1', name: 'Nhiệt độ', type: 'temperature', unit: '°C' },
    { id: 'humi1', name: 'Độ ẩm', type: 'humidity', unit: '%' },
    { id: 'light1', name: 'Ánh sáng', type: 'light', unit: 'lux' }
  ]
}

// Ví dụ: ACT-01 (Đèn)
{
  actuators: [
    { id: 'light_main', name: 'Đèn chính', type: 'light' },
    { id: 'light_ambient', name: 'Đèn ambient', type: 'light' }
  ],
  pwmChannels: [
    { id: 'dimmer1', name: 'Độ sáng', minValue: 0, maxValue: 100, unit: '%' }
  ]
}
```

### 7.2. File Cấu Hình (`/backend/config/env.js`)

```javascript
module.exports = {
  mqtt: {
    brokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://broker.emqx.io:1883',
    topicRoot: process.env.MQTT_TOPIC_ROOT || 'iot',
    clientId: process.env.MQTT_CLIENT_ID || 'backend-server',
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD
  },
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID
  },
  app: {
    jwtSecret: process.env.JWT_SECRET,
    port: process.env.PORT || 3001
  }
};
```

---

## 8. MQTT Message Protocol

### 8.1. Topic Structure

```
iot/                                # topicRoot
├── devices/
│   ├── {deviceCode}/
│   │   ├── telemetry      # Thiết bị gửi dữ liệu cảm biến
│   │   ├── status         # online/offline
│   │   ├── commands       # Server gửi lệnh điều khiển
│   │   └── acks           # Thiết bị xác nhận đã nhận lệnh
```

### 8.2. Message Types

#### Telemetry (Device → Server)

```json
{
  "deviceCode": "MULTI-01",
  "timestamp": "2026-01-15T10:30:00Z",
  "temperature": 26.5,
  "humidity": 65,
  "lux": 450,
  "motion": 0
}
```

**Xử lý bởi:** `mqttService.js` → `handleTelemetryMessage()`

#### Status (Device → Server)

```json
{
  "status": "online",
  "deviceType": "sensor_node",
  "components": {
    "sensors": {
      "temperature": { "unit": "°C", "min": 20, "max": 30 }
    }
  },
  "timestamp": "2026-01-15T10:30:00Z"
}
```

**Xử lý bởi:** `mqttService.js` → `handleStatusMessage()`

#### Command (Server → Device)

```json
{
  "commandId": "cmd-uuid-123",
  "action": "turn_on",
  "payload": { "state": "on" },
  "ackTopic": "iot/devices/LIGHT-01/acks",
  "timestamp": "2026-01-15T10:30:00Z"
}
```

**Gửi bởi:** `deviceController.js` → `mqttService.js` → `publishDeviceCommand()`

#### ACK (Device → Server)

```json
{
  "commandId": "cmd-uuid-123",
  "status": "acked",
  "action": "turn_on",
  "deviceCode": "LIGHT-01",
  "state": { "brightness": 100, "status": "on" },
  "timestamp": "2026-01-15T10:30:01Z"
}
```

**Xử lý bởi:** `mqttService.js` → `handleAckMessage()`

---

## 9. Tự Động Hóa & Cảnh Báo

### 9.1. Luồng Cảnh Báo

```
[MQTT nhận telemetry] 
      │
      ▼
[alertService.maybeCreateAlert()]
      │
      ├─> Đọc settings (alertRules) từ DB
      │
      ├─> Kiểm tra: nhiệt độ > ngưỡng?
      │
      ├─> Kiểm tra cooldown (tránh spam)
      │
      ├─> Tạo Alert record trong DB
      │
      ├─> Gửi Telegram (nếu enabled)
      │
      ├─> Queue email (nếu configured)
      │
      └─> emitEvent("alert:new", alert) → WebSocket
```

### 9.2. Luồng Automation (Rule)

```
[MQTT nhận telemetry]
      │
      ▼
[automationService.checkRules()]
      │
      ├─> Query tất cả rules từ DB
      │
      ├─> Match: rule.triggerDeviceId == telemetry.deviceId
      │
      ├─> Eval: nhiệt độ > 30 (condition)
      │
      ├─> YES → publishDeviceCommand()
      │           │
      │           ▼
      │      Gửi lệnh đến thiết bị action
      │
      └─> Log rule execution
```

### 9.3. Ví Dụ Rule

```javascript
// Database: Rules table
{
  name: "Bật quạt khi nhiệt độ cao",
  triggerDeviceId: 3,        // SENSOR-03
  triggerDataType: "temperature",
  conditionOp: ">",
  threshold: 30,
  actionDeviceId: 5,         // ACT-02 (Quạt)
  actionPayload: { action: "turn_on" },
  isActive: true
}
```

---

## 10. Quick Reference: Lệnh Hữu Ích

```bash
# Khởi động hệ thống
npm start                    # Chạy backend
npm run seed                 # Tạo dữ liệu mẫu
npm run simulate             # Chạy device simulator

# Frontend
cd frontend && npm run dev   # Chạy dev server (Vite)
cd frontend && npm run build # Build production

# Database
npm run db:reset             # Xóa và tạo lại DB
npm run migrate              # Chạy migrations

# Kiểm tra
npm run logs                 # Xem logs
```

---

## 11. Troubleshooting

| Vấn Đề | Nguyên Nhân | Cách Fix |
|--------|-------------|----------|
| Không nhận được dữ liệu | MQTT broker không kết nối | Kiểm tra `env.js` brokerUrl |
| Frontend không real-time | WebSocket disconnected | Refresh trang, kiểm tra port 3001 |
| Không gửi được lệnh | Thiết bị offline | Kiểm tra `isOnline` trong DB |
| Không nhận cảnh báo | Telegram chưa cấu hình | Thêm TELEGRAM_BOT_TOKEN vào .env |
| Biểu đồ trống | Chưa có dữ liệu SensorData | Chạy `npm run simulate` hoặc seed |

---

> **Lưu ý Demo**: Khi demo cho người khác, nên:
> 1. Chạy `npm run seed` trước
> 2. Chạy `npm run simulate` để có dữ liệu real-time
> 3. Mở Wokwi nếu muốn demo phần cứng thật
> 4. Giải thích luồng: Thiết bị → MQTT → Backend → Frontend
