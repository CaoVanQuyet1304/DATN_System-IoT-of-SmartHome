# 📚 TÀI LIỆU HỆ THỐNG IoT DEVICE MONITORING

## 🎯 Tổng Quan Hệ Thống

Hệ thống **IoT Device Monitoring System** là nền tảng giám sát và điều khiển thiết bị IoT toàn diện, bao gồm:
- **Backend**: Node.js/Express API với MQTT broker
- **Frontend**: Vue 3 SPA với real-time dashboard
- **Firmware**: Arduino/ESP32 cho 3 loại thiết bị (Sensor, Air Quality, HVAC)
- **Mô phỏng**: Wokwi cho phép test không cần phần cứng thật

---

## 📁 Cấu Trúc Thư Mục Chi Tiết

```
IoT-device-monitoring-system/
│
├── 📂 backend/                    # API Server & MQTT Handler
│   ├── app.js                     # Express app initialization
│   ├── server.js                  # Entry point, khởi động server
│   ├── 📂 config/                 # Configuration files
│   ├── 📂 controllers/            # Request handlers (MVC - Controller layer)
│   ├── 📂 middlewares/            # Express middlewares
│   ├── 📂 models/                 # Database models (MVC - Model layer)
│   ├── 📂 routes/                 # API Routes definition
│   ├── 📂 services/               # Business logic & External services
│   ├── 📂 utils/                  # Utility functions
│   └── 📂 validators/             # Input validation schemas
│
├── 📂 frontend/                   # Vue 3 Single Page Application
│   ├── index.html                 # Entry HTML file
│   ├── package.json               # NPM dependencies
│   ├── vite.config.js             # Vite build configuration
│   ├── 📂 css/                    # Global stylesheets
│   └── 📂 src/                    # Source code chính
│       ├── main.js                # Vue app initialization
│       ├── App.vue                # Root component
│       ├── router.js              # Vue Router configuration
│       ├── 📂 api/                # API client modules
│       ├── 📂 components/         # Vue components
│       ├── 📂 composables/        # Vue 3 composables
│       └── 📂 views/              # Page-level Vue components
│
├── 📂 firmware/                   # Arduino/ESP32 firmware
├── 📂 wokwi/                      # Wokwi circuit simulation
├── 📂 database/                   # Database schema & migrations
├── 📂 docs/                       # Documentation
└── 📂 scripts/                    # Utility scripts
```

---

## 🔧 Chức Năng Chi Tiết Từng File

### **Backend - Core Files**

| File | Chức Năng | Luồng Dữ Liệu |
|------|-----------|---------------|
| `server.js` | Khởi động HTTP server (port 3000), kết nối MQTT | Entry point → Load config → Start server |
| `app.js` | Express app setup, middleware mounting | Import routes → Apply middleware → Export app |
| `routes/api.js` | Định nghĩa tất cả REST API endpoints | Map URL → Controller function |
| `config/database.js` | MySQL connection pool singleton | Các model query DB qua pool này |
| `config/env.js` | Load biến môi trường từ `.env` | `.env` → `process.env` |

### **Backend - Controllers (Xử lý request)**

| File | Chức Năng | API Endpoints Chính |
|------|-----------|---------------------|
| `authController.js` | Xác thực người dùng | `POST /api/auth/login`, `POST /api/auth/register` |
| `deviceController.js` | CRUD thiết bị, trạng thái | `GET/POST/PUT/DELETE /api/devices` |
| `sensorDataController.js` | Dữ liệu cảm biến cho charts | `GET /api/sensor-data` |
| `alertController.js` | Quản lý cảnh báo | `GET /api/alerts`, `PUT /api/alerts/threshold` |
| `userController.js` | Quản lý người dùng (admin) | `GET/POST/PUT/DELETE /api/users` |
| `ruleController.js` | Luật tự động hóa | `GET/POST/PUT/DELETE /api/rules` |
| `scheduleController.js` | Lập lịch tác vụ | `GET/POST/PUT/DELETE /api/schedules` |

### **Backend - Services (Business Logic)**

| File | Chức Năng | Tương Tác |
|------|-----------|-----------|
| `mqttClient.js` | Kết nối MQTT broker EMQX Cloud | Backend ↔ EMQX Cloud |
| `mqttHandler.js` | Xử lý message MQTT | Subscribe → Parse → Save to DB |
| `alertService.js` | Kiểm tra ngưỡng, tạo cảnh báo | Sensor data → Threshold check → Alert |
| `notificationService.js` | Gửi thông báo đa kênh | Alert → Telegram/Email |
| `telegramService.js` | Bot Telegram notifications | HTTP API → Telegram |
| `emailService.js` | Gửi email qua SMTP | nodemailer → User inbox |
| `ruleEngine.js` | Thực thi luật tự động hóa | Condition met → Execute action |
| `scheduler.js` | Quản lý cron jobs | Time trigger → Run task |

### **Backend - Models (Database)**

| File | Table SQL | Chức Năng |
|------|-----------|-----------|
| `user.js` | `users` | Người dùng, authentication |
| `device.js` | `devices` | Thiết bị, metadata, configuration |
| `sensorData.js` | `sensor_data` | Dữ liệu cảm biến thô (time-series) |
| `alert.js` | `alerts` | Cảnh báo ngưỡng |
| `deviceStatus.js` | `device_status` | Trạng thái online/offline |
| `rule.js` | `rules` | Luật tự động hóa |
| `schedule.js` | `schedules` | Lịch trình tác vụ |
| `auditLog.js` | `audit_logs` | Nhật ký hoạt động người dùng |

### **Frontend - Views (Pages)**

| File | Route | Chức Năng Chính |
|------|-------|-----------------|
| `LoginView.vue` | `/login` | Đăng nhập, JWT token storage |
| `RegisterView.vue` | `/register` | Đăng ký tài khoản mới |
| `DashboardView.vue` | `/` | Biểu đồ real-time, thống kê, cảnh báo gần đây |
| `DevicesView.vue` | `/devices` | Quản lý thiết bị, CRUD, chi tiết, phân trang |
| `ControlView.vue` | `/control` | Điều khiển actuator (relay, PWM, fan...) |
| `HistoryView.vue` | `/history` | Lịch sử cảnh báo, bộ lọc, xuất CSV |
| `SettingsView.vue` | `/settings` | Cấu hình ngưỡng, thông báo, MQTT |
| `UsersManagementView.vue` | `/users` | Quản lý người dùng (admin only) |
| `AuditLogView.vue` | `/audit-logs` | Nhật ký hệ thống (admin only) |
| `RulesView.vue` | `/rules` | Luật tự động hóa (admin only) |
| `SchedulesView.vue` | `/schedules` | Lập lịch tác vụ (admin only) |

### **Frontend - Components**

| File | Dùng Trong | Chức Năng |
|------|------------|-----------|
| `Layout.vue` | Tất cả pages | Layout wrapper (sidebar + content area) |
| `Sidebar.vue` | `Layout.vue` | Navigation menu, route links |
| `Header.vue` | `Layout.vue` | Top bar, user info, logout |
| `DeviceDetailModal.vue` | Dashboard, Devices | Modal xem chi tiết thiết bị (tabs: info, sensors, hardware, network) |
| `DeviceModal.vue` | DevicesView | Modal thêm/sửa thiết bị |
| `FanControls.vue` | ControlView | Điều khiển quạt (bật/tắt, tốc độ, xoay) |
| `LightControls.vue` | ControlView | Điều khiển đèn (bật/tắt, độ sáng, màu) |
| `PumpControls.vue` | ControlView | Điều khiển máy bơm (bật/tắt, chế độ) |
| `ConfirmModal.vue` | Global | Modal xác nhận xóa/hành động |
| `Toast.vue` | Global | Hiển thị thông báo toast |

### **Firmware & Wokwi**

| File | Thiết Bị | Chức Năng |
|------|----------|-----------|
| `MULTI-01.ino` | ESP32 + DHT22 + PIR + OLED | Gửi nhiệt độ, độ ẩm, chuyển động qua MQTT |
| `AIR-01.ino` | ESP32 + MQ-2 + LED | Phát hiện khói/gas, cảnh báo |
| `HVAC-01.ino` | ESP32 + Relay + DHT22 | Nhận lệnh MQTT, điều khiển relay |
| `diagram.json` | Wokwi | Định nghĩa sơ đồ mạch điện tử |
| `wokwi.toml` | Wokwi | Cấu hình simulator |

---

## 🔄 Luồng Nghiệp Vụ Chi Tiết

### **1. Luồng Đăng Nhập**

```
[User] → Nhập username/password [LoginView.vue]
    ↓ POST /api/auth/login
[Frontend] → Gửi request axios
    ↓
[Backend] → authController.login()
    ↓
    → userModel.findByUsername()
    → bcrypt.compare(password)
    → JWT.sign({ userId, role }, SECRET)
    ↓ Response { token, user }
[Frontend] → Lưu token localStorage
    ↓ Vue Router
[User] → Chuyển đến Dashboard
```

**Files liên quan:** `LoginView.vue` → `api/index.js` → `authController.js` → `user.js`

---

### **2. Luồng Gửi Dữ Liệu Sensor (Telemetry Flow)**

```
[Wokwi/ESP32] → Kết nối WiFi "Wokwi-GUEST"
    ↓
    → Kết nối MQTT broker (EMQX Cloud)
    → Publish: topic "iot/telemetry"
    → Payload: { deviceId, dataType, dataValue, unit, timestamp }
    ↓
[EMQX Cloud Broker] → Route message
    ↓
[Backend mqttClient] → Subscribed to "iot/telemetry"
    ↓ mqttHandler.onMessage()
    → Parse JSON payload
    → Validate data
    → sensorDataModel.insert(data)
    → Save to MySQL
    ↓
    → alertService.checkThreshold(data)
    → So sánh với ngưỡng (threshold)
    → Nếu vượt ngưỡng: alertModel.insert()
    ↓
    → notificationService.send()
    → telegramService.sendMessage() OR emailService.send()
    ↓
    → WebSocket.emit('telemetry:update', data)
    → WebSocket.emit('alert:new', alert) [nếu có]
    ↓
[Frontend Dashboard] → Socket listener nhận data
    → Cập nhật chart (Chart.js)
    → Cập nhật sensor cards
    → Hiển thị cảnh báo mới
```

**Files liên quan:**
- Wokwi: `MULTI-01.ino`
- Backend: `mqttClient.js` → `mqttHandler.js` → `sensorData.js` → `alertService.js` → `notificationService.js`
- Frontend: `DashboardView.vue` (socket listeners, chart update)

---

### **3. Luồng Điều Khiển Thiết Bị (Command Flow)**

```
[User] → Click "Bật đèn" [ControlView.vue]
    ↓
[Frontend] → toggleActuator(device, actuator)
    → POST /api/devices/{id}/control
    → Body: { action: 'setOutput', payload: { channel, state } }
    ↓
[Backend] → deviceController.sendCommand()
    → Verify user permission
    → mqttClient.publish()
    → Topic: "iot/commands/{deviceId}"
    → Payload: { action, payload, timestamp }
    ↓
[EMQX Cloud] → Route đến thiết bị
    ↓
[Wokwi/ESP32 HVAC-01] → Subscribed "iot/commands/{deviceId}"
    → Parse command
    → digitalWrite(RELAY_PIN, HIGH/LOW)
    → Bật/tắt thiết bị thực tế
    → Publish ACK: "iot/ack/{deviceId}"
    ↓
[Backend mqttHandler] → Nhận ACK
    → deviceStatusModel.update()
    → WebSocket.emit('device:status', update)
    ↓
[Frontend] → Nhận WebSocket update
    → Cập nhật UI (đổi màu button, trạng thái)
    → Hiển thị "Thành công"
```

**Files liên quan:**
- Frontend: `ControlView.vue` → `FanControls.vue`/`LightControls.vue`/...
- Backend: `deviceController.js` → `mqttClient.js` → `mqttHandler.js` → `deviceStatus.js`
- Wokwi: `HVAC-01.ino`

---

### **4. Luồng Cảnh Báo (Alert Flow)**

```
[Sensor Data Mới] → Nhiệt độ 40°C (ngưỡng là 35°C)
    ↓
[alertService.checkThreshold()]
    → Query alertThreshold from settings
    → Compare: 40°C > 35°C
    → Vượt ngưỡng! Tạo cảnh báo
    ↓
[alertModel.insert()]
    → Lưu vào DB: { deviceId, type: 'temperature', 
                    severity: 'high', message: 'Nhiệt độ cao', 
                    threshold: 35, actualValue: 40 }
    ↓
[notificationService.send()]
    → Check user preferences
    → telegramService.sendMessage()
       "🚨 CẢNH BÁO: Nhiệt độ cao tại SENSOR-01 (40°C > 35°C)"
    → OR emailService.sendAlertEmail()
    ↓
[WebSocket] → emit('alert:new', alertData)
    ↓
[Frontend Dashboard]
    → Toast notification hiện lên
    → Thêm vào danh sách "Cảnh báo gần đây"
    → Badge đỏ trên icon chuông
    ↓
[User] → Click cảnh báo
    → Chuyển đến HistoryView
    → Đánh dấu đã đọc
```

**Files liên quan:**
- Backend: `alertService.js` → `alert.js` → `notificationService.js` → `telegramService.js`/`emailService.js`
- Frontend: `DashboardView.vue` → `HistoryView.vue`

---

### **5. Luồng Luật Tự Động (Automation Rule)**

```
[Scheduler] → Chạy mỗi phút (node-cron)
    ↓
[ruleEngine.evaluateAll()]
    → Query active rules từ DB
    → For each rule:
        ↓
        → Evaluate condition
          "IF temperature > 30 AND time > 18:00"
        ↓
        → Query sensorData (latest value)
        → Check: 32°C > 30°C? YES
        → Check: 19:30 > 18:00? YES
        → Condition = TRUE
        ↓
        → Execute actions
          "THEN turn ON fan (HVAC-01)"
        ↓
        → deviceController.sendCommand()
        → mqttClient.publish('iot/commands/HVAC-01')
        ↓
        → Log execution to auditLog
        → Update rule lastExecuted
```

**Files liên quan:** `scheduler.js` → `ruleEngine.js` → `rule.js` → `deviceController.js`

---

## 📋 Hướng Dẫn Chạy Hệ Thống Từ Đầu

### **Bước 1: Chuẩn Bị**

**Yêu cầu:**
- Node.js v18+
- MySQL 8.0+
- VS Code + Wokwi Extension

**Clone & Install:**
```bash
git clone <repo-url>
cd IoT-device-monitoring-system

# Install dependencies
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### **Bước 2: Database Setup**

```bash
# Tạo database
mysql -u root -p
CREATE DATABASE iot_monitoring;

# Import schema
cd database
mysql -u root -p iot_monitoring < schema.sql
cd ..
```

### **Bước 3: Cấu Hình**

```bash
# Tạo file .env
cp .env.example .env

# Edit .env với thông tin:
# - Database credentials
# - JWT secret
# - MQTT broker (EMQX Cloud)
# - Telegram bot token (optional)
```

### **Bước 4: Chạy Hệ Thống**

**Terminal 1 - Backend:**
```bash
cd backend
npm start
# Server chạy tại http://localhost:3000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
# App chạy tại http://localhost:3001
```

### **Bước 5: Chạy Mô Phỏng Wokwi**

```
1. Mở VS Code
2. Mở file: wokwi/MULTI-01/diagram.json
3. Nhấn F1 → "Wokwi: Start Simulator"
4. Hoặc click nút ▶ xuất hiện trên file
5. Simulator mở ra, hiển thị mạch ESP32 + cảm biến
```

**Lưu ý:**
- Không cần compile để xem mạch
- Nếu muốn gửi dữ liệu thật → compile firmware (xem wokwi/README.md)
- ESP32 trong Wokwi tự động kết nối WiFi "Wokwi-GUEST" và MQTT broker

---

## 🎮 Demo Scenarios

### **Scenario 1: Xem Dữ Liệu Real-time**
```
1. Chạy Wokwi MULTI-01
2. Mở Dashboard (localhost:3001)
3. Login: admin/admin
4. Quan sát:
   - Biểu đồ nhiệt độ cập nhật mỗi 10s
   - Card hiển thị giá trị hiện tại
   - Legend hiển thị: SENSOR-01 • Phòng khách
```

### **Scenario 2: Tạo Cảnh Báo**
```
1. Vào Settings → Cảnh báo
2. Set ngưỡng nhiệt độ: 30°C
3. Trong Wokwi, click DHT22 → set nhiệt độ 35°C
4. Quan sát:
   - Cảnh báo xuất hiện trên Dashboard
   - Toast notification hiện lên
   - Telegram nhận tin nhắn (nếu cấu hình)
```

### **Scenario 3: Điều Khiển Thiết Bị**
```
1. Chạy Wokwi HVAC-01
2. Vào Control Center
3. Tìm HVAC-01 → Click "Bật"
4. Quan sát:
   - Lệnh gửi qua MQTT
   - LED trên Wokwi sáng lên (relay ON)
   - UI cập nhật trạng thái
```

---

## 🔗 Tích Hợp & Mở Rộng

### **Thêm Thiết Bị Mới:**
1. Tạo file `.ino` trong `firmware/`
2. Tạo folder trong `wokwi/` với `diagram.json`
3. Thêm loại thiết bị trong `deviceController.js`
4. Thêm UI controls trong `ControlView.vue`

### **Thêm Loại Cảm Biến:**
1. Thêm chart trong `DashboardView.vue`
2. Thêm màu trong `deviceColors` array
3. Cập nhật `fetchSensorDataByDevice()` để query loại mới

### **Thêm Kênh Thông Báo:**
1. Tạo service mới trong `backend/services/`
2. Thêm vào `notificationService.js`
3. Cập nhật UI trong `SettingsView.vue`

---

## 📞 Hỗ Trợ

- **Wokwi Guide**: `wokwi/README.md`
- **API Docs**: `docs/postman_collection.json`
- **Deploy Guide**: `DEPLOY.md`
