# 🚀 Hướng Dẫn Deploy – IoT Device Monitoring System

## Yêu Cầu Hệ Thống

| Phần mềm | Phiên bản tối thiểu |
|----------|-------------------|
| Node.js  | ≥ 18.x            |
| MySQL    | ≥ 8.0             |
| npm      | ≥ 9.x             |

---

## ⚡ Deploy Nhanh (Local/Development)

```bash
# 1. Giải nén
unzip IoT-device-monitoring-system-v4-final.zip
cd IoT-fixed

# 2. Cài dependencies
npm install

# 3. Cấu hình môi trường
cp .env .env.backup   # backup nếu cần
# Chỉnh sửa .env (xem phần cấu hình bên dưới)

# 4. Tạo database MySQL
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS system_monitoring CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 5. Khởi tạo dữ liệu ban đầu (chạy 1 lần)
npm run seed

# 6. Khởi động server
npm start
# → Truy cập: http://localhost:3001

# 7. Chạy thiết bị giả lập (terminal riêng)
npm run simulate
```

---

## ⚙️ Cấu Hình `.env`

```env
# Server
PORT=3001
APP_NAME=IoT Monitoring System

# Database MySQL
DB_HOST=localhost
DB_PORT=3306
DB_NAME=system_monitoring
DB_USER=root
DB_PASSWORD=123456

# MQTT Broker (EMQX Cloud - đã cấu hình sẵn)
MQTT_BROKER_URL=mqtts://bdddc210.ala.asia-southeast1.emqxsl.com:8883
MQTT_USERNAME=cvquyet0103
MQTT_PASSWORD=123456
MQTT_CLIENT_ID=server-iot-monitor
MQTT_TOPIC_ROOT=iot-monitor

# Telegram Bot (đã cấu hình sẵn)
TELEGRAM_BOT_TOKEN=8677284001:AAExhgtd1R6fkohPQ2Qq1PODutEXrXRErgE
TELEGRAM_CHAT_ID=8604783178
ALERT_IMAGE_URL=https://images.unsplash.com/photo-1516569422863-1b2fcb1d5f73?auto=format&fit=crop&w=1200&q=80

# JWT Secret (nên đổi trước khi production)
JWT_SECRET=iot-monitoring-jwt-secret-2026-change-in-production
```

---

## 🔐 Tài Khoản Mặc Định

| Tài khoản | Mật khẩu    | Quyền |
|-----------|-------------|-------|
| admin     | admin123    | Admin (toàn quyền) |
| operator  | operator123 | Operator (xem + điều khiển thiết bị được cấp quyền) |

---

## 📦 Scripts Có Sẵn

```bash
npm start          # Khởi động server production
npm run dev        # Khởi động server development (nodemon)
npm run seed       # Tạo admin user + settings mặc định
npm run simulate   # Chạy 16 thiết bị IoT giả lập
```

### Cập nhật hệ thống đã triển khai

Trước khi cập nhật backend, sao lưu database và chạy `database/migrations/20261021_remove_user_role.sql`.
Migration chuyển tài khoản role `user` sang `operator`, giới hạn quyền thiết bị ở mức `view`/`control`,
và đổi role mặc định thành `operator`. Operator mới đăng ký chưa được truy cập thiết bị cho đến khi
admin cấp quyền. Sau đó triển khai backend/frontend mới.

---

## 🏗️ Deploy Production (VPS/Server)

### Bước 1: Cài đặt môi trường
```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs mysql-server

# Tạo database
sudo mysql -e "CREATE DATABASE system_monitoring CHARACTER SET utf8mb4;"
sudo mysql -e "CREATE USER 'iotuser'@'localhost' IDENTIFIED BY 'StrongPass123!';"
sudo mysql -e "GRANT ALL ON system_monitoring.* TO 'iotuser'@'localhost';"
```

### Bước 2: Deploy ứng dụng
```bash
# Upload và giải nén
unzip IoT-device-monitoring-system-v4-final.zip
cd IoT-fixed
npm install --production

# Cập nhật .env với thông tin production
nano .env   # Đổi DB_USER, DB_PASSWORD, JWT_SECRET

npm run seed
```

### Bước 3: Chạy với PM2 (khuyên dùng)
```bash
# Cài PM2
npm install -g pm2

# Khởi động server
pm2 start src/server.js --name "iot-server"

# Khởi động simulator (nếu cần)
pm2 start simulator.js --name "iot-simulator"

# Tự khởi động khi reboot
pm2 startup
pm2 save

# Xem logs
pm2 logs iot-server
```

### Bước 4: Nginx Reverse Proxy (tùy chọn)
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 🔌 Kết Nối Thiết Bị IoT Thật

Firmware thiết bị thật cần cấu hình:

```cpp
// WiFi
const char* ssid     = "TÊN_WIFI";
const char* password = "MẬT_KHẨU_WIFI";

// MQTT Broker
const char* mqtt_host = "bdddc210.ala.asia-southeast1.emqxsl.com";
const int   mqtt_port = 8883;   // TLS
const char* mqtt_user = "cvquyet0103";
const char* mqtt_pass = "123456";

// Topic format
// Gửi telemetry: iot-monitor/devices/DEVICE_CODE/telemetry
// Nhận lệnh:     iot-monitor/devices/DEVICE_CODE/commands
// Gửi trạng thái: iot-monitor/devices/DEVICE_CODE/status
```

**Payload telemetry (JSON):**
```json
{
  "deviceCode": "MULTI-01",
  "timestamp": "2026-04-19T10:00:00.000Z",
  "temperature": 26.5,
  "humidity": 65.2
}
```

---

## 🧪 Kiểm Tra Hoạt Động

```bash
# 1. Kiểm tra server
curl http://localhost:3001/api/health

# 2. Đăng nhập lấy token
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# 3. Lấy danh sách thiết bị
curl http://localhost:3001/api/devices \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 📊 Kiến Trúc Hệ Thống

```
Browser (Port 3001)
    ↕ HTTP REST + Socket.io
Node.js Server (Express)
    ↕ Sequelize ORM
MySQL Database
    
Node.js Server
    ↕ MQTT over TLS
EMQX Cloud Broker
    ↕ MQTT
ESP32/ESP8266 Devices / Simulator
```

---

## ❓ Xử Lý Sự Cố

| Lỗi | Nguyên nhân | Giải pháp |
|-----|-------------|-----------|
| `ECONNREFUSED 3306` | MySQL chưa chạy | `sudo service mysql start` |
| `ER_NOT_SUPPORTED_AUTH_MODE` | MySQL 8 auth plugin | Chạy: `ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY 'password'` |
| Trắng trang sau đăng nhập | Token không hợp lệ | Xóa localStorage, đăng nhập lại |
| MQTT không kết nối | Broker URL sai | Kiểm tra `.env` MQTT_BROKER_URL |
| Không nhận dữ liệu | Simulator chưa chạy | Mở terminal mới: `npm run simulate` |
