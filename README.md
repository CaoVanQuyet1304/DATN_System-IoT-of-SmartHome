# IoT Device Monitoring System

Hệ thống giám sát và điều khiển thiết bị IoT trong nhà. Thiết bị (ESP32/Wokwi hoặc trình giả lập) gửi dữ liệu cảm biến qua **MQTT**; backend **Node.js/Express** lưu dữ liệu vào **MySQL**, tạo cảnh báo và phát sự kiện thời gian thực qua **Socket.IO** cho giao diện **Vue 3 + Chart.js**. Người dùng có thể theo dõi biểu đồ, xử lý cảnh báo, cấu hình tự động hóa và gửi lệnh điều khiển ngược về thiết bị qua MQTT.

> Tài liệu này hướng dẫn từ đầu: **tải mã nguồn từ GitHub → cấu hình → chạy → sử dụng hệ thống.**

---

## Mục lục

1. [Tính năng chính](#1-tính-năng-chính)
2. [Kiến trúc hệ thống](#2-kiến-trúc-hệ-thống)
3. [Yêu cầu hệ thống](#3-yêu-cầu-hệ-thống)
4. [Cài đặt nhanh](#4-cài-đặt-nhanh)
5. [Cấu hình file .env](#5-cấu-hình-file-env)
6. [Tạo cơ sở dữ liệu](#6-tạo-cơ-sở-dữ-liệu)
7. [Tạo tài khoản quản trị (admin)](#7-tạo-tài-khoản-quản-trị-admin)
8. [Chạy hệ thống](#8-chạy-hệ-thống)
9. [Cấu hình MQTT Broker](#9-cấu-hình-mqtt-broker)
10. [Trình giả lập thiết bị (Simulator)](#10-trình-giả-lập-thiết-bị-simulator)
11. [Hướng dẫn sử dụng giao diện](#11-hướng-dẫn-sử-dụng-giao-diện)
12. [Mô phỏng phần cứng với Wokwi (tùy chọn)](#12-mô-phỏng-phần-cứng-với-wokwi-tùy-chọn)
13. [Danh sách API](#13-danh-sách-api)
14. [npm scripts](#14-npm-scripts)
15. [Xử lý sự cố thường gặp](#15-xử-lý-sự-cố-thường-gặp)
16. [Lưu ý bảo mật](#16-lưu-ý-bảo-mật)

---

## 1. Tính năng chính

- **Dashboard thời gian thực**: tổng quan thiết bị online/offline, cảnh báo mới, các chỉ số môi trường.
- **Quản lý thiết bị**: thêm/sửa/xóa thiết bị, khai báo loại, vị trí, thành phần phần cứng, nhóm thiết bị.
- **Dữ liệu cảm biến & biểu đồ**: lưu telemetry vào MySQL, xem lịch sử và biểu đồ theo thời gian (Chart.js).
- **Điều khiển thiết bị**: gửi lệnh xuống thiết bị qua MQTT, theo dõi trạng thái `pending → sent → acked/failed/timeout`.
- **Cảnh báo (Alert)**: tạo cảnh báo khi dữ liệu vượt ngưỡng, vòng đời `new → acknowledged → resolved`, gửi Telegram/Email.
- **Tự động hóa**: Rule (theo điều kiện cảm biến) và Schedule (theo cron) tự động gửi lệnh.
- **Phân quyền**: vai trò `admin`/`user` và quyền chi tiết theo từng thiết bị (`view`/`control`).
- **Audit log**: ghi lại các thao tác quan trọng.
- **Nhóm thiết bị (Device Groups)** và **mẫu lệnh (Command Templates)**.

---

## 2. Kiến trúc hệ thống

```text
Thiết bị (ESP32 / Wokwi / Simulator)
        │  MQTT: telemetry, status, ack
        ▼
   MQTT Broker  ◄──── command ────  Backend Node.js / Express
                                        │
                                   Sequelize ORM
                                        │
                                      MySQL
                                        │
                         REST API + Socket.IO
                                        │
                          Frontend: Vue 3 + Chart.js
```

**Cấu trúc thư mục chính**

```text
IoT_System_DATN/
├── backend/            # API server Node.js/Express
│   ├── server.js       # Entry point
│   ├── app.js          # Cấu hình Express + route
│   ├── config/         # env.js, database.js
│   ├── routes/         # api.js
│   ├── controllers/    # Xử lý request
│   ├── services/       # MQTT, alert, notification, automation...
│   ├── models/         # Sequelize models
│   ├── middlewares/    # auth, phân quyền, validate
│   └── validators/, utils/
├── frontend/           # Giao diện Vue 3 (Vite)
│   └── src/ (views, components, stores, composables, utils)
├── database/
│   ├── schema.sql      # Script tạo database đầy đủ (17 bảng + trigger)
│   └── truncate_all.sql# Xóa toàn bộ dữ liệu (dùng khi seed lại)
├── simulator.js        # Giả lập nhiều thiết bị tự động
├── demo-simulator.js   # Giả lập tương tác từ terminal
├── wokwi/              # Mạch mô phỏng Wokwi (DEMO-01, HVAC-01, ...)
├── .env                # Cấu hình môi trường (KHÔNG commit)
└── package.json
```

---

## 3. Yêu cầu hệ thống

| Thành phần | Yêu cầu | Ghi chú |
|---|---|---|
| Node.js | >= 18.x | Kiểm tra: `node -v` |
| npm | >= 9.x | Đi kèm Node.js |
| MySQL | 8.x (hoặc MariaDB 10.4+) | Cần chạy sẵn dịch vụ MySQL |
| MQTT Broker | Tùy chọn | Cần nếu muốn nhận dữ liệu/điều khiển thiết bị |
| Git | Bất kỳ | Để tải mã nguồn |

---

## 4. Cài đặt nhanh

```bash
# 1. Tải mã nguồn
git clone https://github.com/CaoVanQuyet1304/IoT-device-monitoring-system.git
cd IoT-device-monitoring-system

# 2. Cài dependencies cho backend + simulator + test
npm install

# 3. Cài dependencies cho frontend
npm --prefix frontend install
```

---

## 5. Cấu hình file .env

Tạo file `.env` tại **thư mục gốc** (cùng cấp với `package.json`). Nội dung mẫu:

```dotenv
# ---- Server ----
PORT=4001
APP_NAME=IoT Monitoring System
JWT_SECRET=doi_thanh_chuoi_bi_mat_cua_ban

# ---- Database (MySQL) ----
DB_HOST=localhost
DB_PORT=3306
DB_NAME=system_monitoring
DB_USER=root
DB_PASSWORD=mat_khau_mysql_cua_ban

# ---- MQTT Broker ----
MQTT_BROKER_URL=mqtt://localhost:1883
MQTT_USERNAME=
MQTT_PASSWORD=
MQTT_CLIENT_ID=server-iot-monitor
MQTT_TOPIC_ROOT=iot-monitor

# ---- Telegram (tùy chọn, để nhận cảnh báo) ----
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
ALERT_IMAGE_URL=

# ---- Email SMTP (tùy chọn) ----
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=email_cua_ban@gmail.com
EMAIL_PASS=app_password_16_ky_tu
EMAIL_FROM=IoT Alert <email_cua_ban@gmail.com>
EMAIL_TO=email_nhan_canh_bao@gmail.com
EMAIL_RETRY_MAX_RETRIES=5
```

**Giải thích các biến quan trọng**

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `PORT` | Cổng chạy backend | `4001` |
| `JWT_SECRET` | Khóa ký token đăng nhập (**nên đổi**) | chuỗi mặc định |
| `DB_*` | Thông tin kết nối MySQL | `localhost`, `root`, `system_monitoring` |
| `MQTT_BROKER_URL` | Địa chỉ broker MQTT | `mqtt://localhost:1883` |
| `MQTT_TOPIC_ROOT` | Tiền tố topic, phải khớp thiết bị | `iot-monitor` |
| `TELEGRAM_*` | Bot và chat nhận cảnh báo (tùy chọn) | trống |
| `EMAIL_*` | Cấu hình gửi mail cảnh báo (tùy chọn) | trống |

> **Chỉ cần `DB_*` và `JWT_SECRET` là hệ thống đã chạy được.** MQTT/Telegram/Email có thể để trống nếu chưa dùng.

**Về cấu hình Email (Gmail):** phải bật xác thực 2 bước và tạo **App Password** (16 ký tự), không dùng mật khẩu Gmail thường.

---

## 6. Tạo cơ sở dữ liệu

Script [`database/schema.sql`](database/schema.sql) tạo database `system_monitoring` với **17 bảng**, đầy đủ khóa ngoại, index và trigger.

**Cách 1 — dùng MySQL CLI (khuyến nghị):**

```bash
mysql -u root -p < database/schema.sql
```

**Cách 2 — dùng công cụ GUI** (MySQL Workbench, DBeaver, HeidiSQL): mở `database/schema.sql` và chạy toàn bộ script.

**Kiểm tra đã tạo đúng:**

```sql
USE system_monitoring;
SHOW TABLES;
```

Kết quả mong đợi (17 bảng):

```text
alert_thresholds, alerts, audit_logs, command_templates, control_methods,
device_commands, device_group_members, device_groups, devices, email_jobs,
notification_settings, rules, schedules, sensor_data, settings,
user_device_permissions, users
```

> Ghi chú: Backend có gọi `sequelize.sync()` khi khởi động, nhưng **sync chỉ tạo các bảng có model Sequelize**. Chạy `schema.sql` trước là cách đầy đủ nhất (bao gồm cả bảng `alert_thresholds`, `command_templates`, `notification_settings` và trigger). Bảng `control_methods` được đồng bộ bởi model Sequelize khi backend khởi động.

---

## 7. Tạo tài khoản quản trị (admin)

Mặc định khi đăng ký qua giao diện, tài khoản có vai trò `user`. Cần nâng một tài khoản thành `admin`.

**Bước 1 — Đăng ký tài khoản qua giao diện** (sau khi đã chạy hệ thống ở [mục 8](#8-chạy-hệ-thống)), dùng email + mật khẩu (>= 6 ký tự). Làm bước này trước để mật khẩu được **mã hóa bcrypt** đúng cách.

**Bước 2 — Nâng cấp thành admin** bằng SQL:

```sql
USE system_monitoring;
UPDATE users SET role = 'admin' WHERE email = 'email_vua_dang_ky@example.com';
```

Sau đó đăng nhập lại để nhận quyền admin (JWT chứa `role`, cần đăng nhập lại để cập nhật).

> Nếu đăng ký qua giao diện chưa khả dụng (ví dụ chưa mở frontend), có thể tạm dùng API: `POST /api/auth/register` với body `{ "email", "password", "fullName" }`, rồi chạy câu `UPDATE` ở trên.

---

## 8. Chạy hệ thống

### 8.1. Chế độ phát triển (khuyến nghị)

Mở **3 terminal** tại thư mục gốc dự án:

```bash
# Terminal 1 - Backend (mặc định cổng 4001)
npm run dev

# Terminal 2 - Frontend Vite (mặc định cổng 3002)
npm --prefix frontend run dev

# Terminal 3 - Trình giả lập thiết bị (tùy chọn)
npm run simulate
```

- Giao diện: mở `http://127.0.0.1:3002`
- Kiểm tra backend: mở `http://localhost:4001/api/health`

### 8.2. Chế độ production (chạy chung một cổng)

Backend sẽ phục vụ giao diện tĩnh từ `frontend/dist`. Cần build frontend trước:

```bash
npm --prefix frontend run build
npm start
```

Sau đó truy cập `http://localhost:4001`.

---

## 9. Cấu hình MQTT Broker

Hệ thống cần một MQTT broker để nhận dữ liệu và gửi lệnh. Có 2 lựa chọn:

**A. Broker cục bộ (đơn giản nhất)** — dùng Eclipse Mosquitto:

```dotenv
MQTT_BROKER_URL=mqtt://localhost:1883
MQTT_USERNAME=
MQTT_PASSWORD=
MQTT_TOPIC_ROOT=iot-monitor
```

**B. Broker cloud (ví dụ EMQX)** — dùng khi thiết bị thật ở xa:

```dotenv
MQTT_BROKER_URL=mqtts://your-broker-host:8883
MQTT_USERNAME=your_user
MQTT_PASSWORD=your_password
MQTT_TOPIC_ROOT=iot-monitor
```

**Quy ước topic** (thay `<root>` = `MQTT_TOPIC_ROOT`, `<CODE>` = `device_code` của thiết bị):

```text
<root>/devices/<CODE>/telemetry   # Thiết bị → Server: dữ liệu cảm biến
<root>/devices/<CODE>/status      # Thiết bị → Server: online/offline (heartbeat)
<root>/devices/<CODE>/commands    # Server → Thiết bị: lệnh điều khiển
<root>/devices/<CODE>/acks        # Thiết bị → Server: xác nhận đã nhận lệnh
```

**Ví dụ payload telemetry:**

```json
{
  "deviceCode": "SENSOR-01",
  "token": "<token được cấp riêng cho SENSOR-01>",
  "temperature": 26.5,
  "humidity": 60,
  "lux": 320
}
```

**Đăng ký và cấp token thiết bị:**

1. Tạo thiết bị trước trong trang quản lý thiết bị hoặc qua API.
2. Cấp token cho một hoặc nhiều thiết bị đã đăng ký:

```bash
npm run device:token -- HVAC-01 AIR-01
```

Lệnh in ra token mới dạng JSON. Mỗi lần chạy sẽ **đổi token cũ**, vì vậy cần cập nhật token trên thiết bị ngay sau khi chạy. Lưu token ở nơi bí mật, không commit vào Git.

Với simulator, đặt các cặp mã thiết bị/token vào `.env`:

```dotenv
SIMULATOR_DEVICE_TOKENS={"HVAC-01":"<token>","AIR-01":"<token>"}
```

Với ESP32/Wokwi, tạo một file `device_secrets.h` cạnh sketch để giữ token ngoài mã nguồn được Git theo dõi:

```cpp
#pragma once
#define DEVICE_AUTH_TOKEN "dán-token-vừa-cấp-tại-đây"
```

Tệp `device_secrets.h` đã được thêm vào `.gitignore`. Không đưa file này lên GitHub hoặc vào gói nộp. Bản tin `status`, `telemetry` và `acks` đều phải gửi token.

> Backend chỉ nhận bản tin từ thiết bị đã tồn tại trong cơ sở dữ liệu và đã được cấp token hợp lệ. Thiết bị lạ, thiết bị chưa có token, token sai hoặc `deviceCode` trong payload không khớp mã trên topic đều bị từ chối; backend không tự tạo thiết bị khi nhận MQTT nữa. Không bật retain cho bản tin status chứa token, để broker không lưu lại thông tin xác thực.

Backend đánh dấu thiết bị **offline** nếu không nhận được status/telemetry trong **60 giây**; thiết bị cần gửi heartbeat định kỳ (khoảng 20 giây) để giữ trạng thái online.

---

## 10. Trình giả lập thiết bị (Simulator)

Không có phần cứng vẫn có thể chạy thử toàn bộ luồng phần mềm.

```bash
npm run simulate         # Giả lập nhiều thiết bị, gửi số liệu tự động
npm run simulate:demo    # Giả lập tương tác, điều khiển giá trị từ terminal
```

Trước khi chạy simulator, tạo thiết bị trên trang quản lý và cấp token cho các mã tương ứng. Ví dụ chế độ demo:

```bash
npm run device:token -- DEMO-SENSOR-01 DEMO-ACTUATOR-01
```

Đưa JSON token mà lệnh in ra vào `SIMULATOR_DEVICE_TOKENS` trong `.env`, rồi mới chạy simulator. Để chuẩn bị 50 thiết bị kiểm thử tải (lệnh này đăng ký các thiết bị `LOAD-0001` đến `LOAD-0050` và cấp token):

```bash
npm run device:token -- --loadtest=50
```

Đưa JSON token được in ra vào `.env` rồi chạy `npm run loadtest`. Chỉ chạy load test sau khi đã cấu hình đúng token; bản tin từ thiết bị chưa provision sẽ bị backend từ chối.

Thiết bị mặc định có sẵn trong simulator: `MULTI-01`, `MULTI-02`, `SENSOR-01/02/03`, `AIR-01`, `WEATHER-01`, `SOIL-01`, `DEMO-SENSOR-01`, `DEMO-ACTUATOR-01`... (xem danh sách đầy đủ trong [`simulator.js`](simulator.js) và [`demo-simulator.js`](demo-simulator.js)).

Các profile mô phỏng dùng phạm vi môi trường tham khảo: nhiệt độ phòng khoảng 22–30 °C, độ ẩm thường 50–70%, ánh sáng trong nhà vài trăm lux và khu vực ngoài trời sáng hơn. Giá trị khói và gas của simulator được gửi với đơn vị ppm để hiển thị trên biểu đồ. Cảm biến MQ-2/MQ-7 trên phần cứng chưa hiệu chuẩn vẫn gửi ADC thô; không thể coi số ADC đó là ppm nếu chưa có thông số hiệu chuẩn riêng.

Trong chế độ `simulate:demo`, dùng các lệnh:

```text
temp 35        # đặt nhiệt độ
humidity 70    # đặt độ ẩm
lux 800        # đặt cường độ sáng
motion 1       # bật cảm biến chuyển động
state          # xem trạng thái hiện tại
help           # xem danh sách lệnh
```

> Simulator xác nhận luồng **MQTT → Backend → MySQL → Socket.IO → Frontend**, không chứng minh đầu ra vật lý.

---

## 11. Hướng dẫn sử dụng giao diện

Sau khi đăng nhập, các khu vực chính:

| Trang | Chức năng |
|---|---|
| **Dashboard** | Tổng quan số thiết bị, cảnh báo mới, dữ liệu mới nhất, biểu đồ tổng hợp. |
| **Devices (Thiết bị)** | Danh sách, thêm/sửa/xóa thiết bị, xem chi tiết, lịch sử và biểu đồ cảm biến. |
| **Control Center (Điều khiển)** | Gửi lệnh tới thiết bị (bật/tắt relay, điều chỉnh PWM...), xem trạng thái lệnh. |
| **Alerts (Cảnh báo)** | Danh sách cảnh báo, xác nhận (ack) và đánh dấu đã xử lý (resolve). |
| **Rules** | Tự động hóa theo điều kiện: nếu cảm biến đạt ngưỡng thì gửi lệnh. |
| **Schedules** | Tự động hóa theo lịch: chạy lệnh theo biểu thức cron. |
| **Device Groups** | Nhóm thiết bị theo khu vực, cấp quyền theo nhóm. |
| **Users (admin)** | Quản lý người dùng, vai trò, cấp/thu hồi quyền thiết bị, audit log. |
| **Settings** | Mọi tài khoản có thể lưu tùy chọn thông báo riêng; quản trị viên cấu hình ngưỡng cảnh báo và hệ thống. |

**Luồng điều khiển thiết bị điển hình:**

1. Vào **Control Center**, chọn thiết bị (phải online).
2. Bật/tắt actuator hoặc điều chỉnh giá trị → backend tạo command và publish lên MQTT.
3. Thiết bị nhận lệnh, thực thi rồi gửi `ack` → trạng thái command chuyển thành `acked`.
4. Nếu thiết bị không phản hồi trong thời gian chờ, command chuyển thành `timeout`.

**Ngưỡng cảnh báo theo thiết bị** (cần token admin):

```http
PUT /api/devices/8/thresholds
Content-Type: application/json
Authorization: Bearer <JWT>

{
  "sensors": [
    {
      "type": "temperature",
      "warningThreshold": 36,
      "criticalThreshold": 40
    }
  ],
  "options": {
    "globalMute": false,
    "triggerDelay": 500,
    "logicEngine": "or",
    "channels": {
      "temperature": { "email": true, "telegram": true }
    }
  }
}
```

Các ngưỡng phải tăng dần: giá trị dưới 36°C bình thường, từ 36°C đến hết 40°C cảnh báo, trên 40°C nguy hiểm. Ngưỡng được lưu trong `alert_thresholds` và áp dụng trực tiếp khi backend xử lý telemetry. `GET /api/devices/:id/thresholds` đọc lại cấu hình. `logicEngine: "and"` yêu cầu mọi cảm biến có mặt trong cùng bản tin telemetry đều vượt ngưỡng.

Cấu hình hệ thống được đọc/lưu qua `GET/PUT /api/settings/system`; dữ liệu nằm trong `settings`. Thay đổi MQTT, cổng ứng dụng, thời gian lưu và heartbeat áp dụng sau khi khởi động lại backend. Mật khẩu MQTT không được trả về API. `POST /api/settings/cleanup` chạy dọn dữ liệu theo chính sách lưu trữ; dịch vụ tạo file backup chưa được triển khai.

Tùy chọn thông báo được lưu riêng theo tài khoản trong `notification_settings`, qua `GET/PUT /api/users/me/notification-settings`. User thường chỉ xem thiết bị được cấp quyền; quyền sửa thông tin thiết bị và ngưỡng cảnh báo vẫn dành cho admin. Nút kiểm tra Telegram dùng Bot Token và Chat ID của tài khoản đang đăng nhập. Với cơ sở dữ liệu đã tạo trước đó, chạy `database/update_notification_settings_quiet_days.sql` để hỗ trợ chọn đủ bảy ngày yên tĩnh.

---

## 12. Mô phỏng phần cứng với Wokwi (tùy chọn)

Cần cài **Wokwi extension** cho VS Code.

- **HVAC-01** (`wokwi/HVAC-01/`): có kết nối MQTT tới backend — dùng để demo **điều khiển từ web xuống mạch** (nhận command, gửi ack).
  1. Đối chiếu broker/credential/topic trong sketch với `.env` backend (không hiển thị thông tin này khi trình bày).
  2. Mở `wokwi/HVAC-01/diagram.json` → chọn **Wokwi: Start Simulator**.
  3. Mở Serial Monitor, xác nhận kết nối Wi-Fi/MQTT và device `HVAC-01` online.
  4. Từ web gửi lệnh bật/tắt, quan sát LED/relay/OLED và log `[CMD]`.

- **DEMO-01** (`wokwi/DEMO-01/`): chạy **logic cục bộ trên mạch, KHÔNG kết nối backend/MQTT**. Chỉ dùng minh họa xử lý trên vi điều khiển.

---

## 13. Danh sách API

Base URL: `http://localhost:4001/api`. Các API bảo vệ cần header `Authorization: Bearer <JWT>`.

| Nhóm | Method & Endpoint | Mục đích |
|---|---|---|
| Health | `GET /health` | Kiểm tra backend hoạt động |
| Auth | `POST /auth/login` | Đăng nhập, nhận JWT |
| Auth | `POST /auth/register` | Đăng ký tài khoản |
| Auth | `GET /auth/profile` | Lấy thông tin cá nhân |
| Auth | `POST /auth/change-password` | Đổi mật khẩu |
| Dashboard | `GET /dashboard/summary` | Số liệu tổng quan |
| Devices | `GET /devices` | Danh sách thiết bị |
| Devices | `POST /devices` | Thêm thiết bị (admin) |
| Devices | `PUT /devices/:id` | Cập nhật thiết bị (admin) |
| Devices | `DELETE /devices/:id` | Xóa thiết bị (admin) |
| Devices | `POST /devices/:id/control` | Gửi lệnh điều khiển (cần quyền control) |
| Devices | `GET /devices/:id/history` | Lịch sử dữ liệu cảm biến |
| Device Groups | `GET/POST/PUT/DELETE /device-groups` | Quản lý nhóm thiết bị |
| Alerts | `GET /alerts` | Danh sách cảnh báo |
| Alerts | `PUT /alerts/:id/ack` \| `/resolve` | Xác nhận / xử lý cảnh báo |
| Sensor Data | `GET /sensor-data` | Truy vấn dữ liệu cảm biến |
| Rules | `GET/POST/PUT/DELETE /rules` | Quản lý tự động hóa (admin) |
| Schedules | `GET/POST/PUT/DELETE /schedules` | Quản lý lịch trình (admin) |
| Users | `GET/POST/DELETE /users` | Quản lý người dùng (admin) |
| Permissions | `POST /permissions/grant` \| `/revoke` | Cấp/thu hồi quyền thiết bị (admin) |
| Audit | `GET /audit-logs?page=&limit=&action=&userId=&dateFrom=&dateTo=` | Nhật ký thao tác phân trang và lọc (admin; tối đa 100 bản ghi/trang) |
| Settings | `GET/PUT /settings` | Đọc/cập nhật cấu hình |
| Settings | `GET/PUT /settings/system` | Đọc/lưu cấu hình hệ thống (admin) |
| Settings | `GET/PUT /devices/:id/thresholds` | Đọc/lưu ngưỡng theo thiết bị (admin) |
| Settings | `POST /settings/cleanup` | Dọn dữ liệu quá hạn (admin) |
| Telegram | `POST /test-telegram` | Gửi thử tin nhắn Telegram |
| Emergency | `POST /emergency-stop` | Dừng khẩn cấp (admin) |

Người dùng thường chỉ nhận danh sách, dashboard, dữ liệu cảm biến, cảnh báo và sự kiện realtime của thiết bị được cấp quyền. Quyền `view` chỉ cho phép xem; quyền `control` cho phép xem và gửi lệnh điều khiển. Admin không bị giới hạn theo thiết bị. Khi thu hồi/cấp quyền, quyền REST và các room Socket.IO được cập nhật theo dữ liệu permission; tài khoản bị vô hiệu hóa không thể tiếp tục gọi API.

---

## 14. npm scripts

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy backend với nodemon (tự reload) |
| `npm start` | Chạy backend (production) |
| `npm --prefix frontend run dev` | Chạy frontend ở chế độ dev (Vite, cổng 3002) |
| `npm --prefix frontend run build` | Build frontend ra `frontend/dist` |
| `npm run simulate` | Chạy simulator nhiều thiết bị tự động |
| `npm run simulate:demo` | Chạy simulator tương tác |
| `npm run device:token -- <CODE...>` | Cấp/đổi token cho các thiết bị đã đăng ký |
| `npm run device:token -- --loadtest=50` | Tạo 50 thiết bị kiểm thử và cấp token |
| `npm run loadtest` | Đo tải MQTT với các thiết bị đã provision |
| `npm test` | Chạy toàn bộ test (Jest) |
| `npm run check` | Kiểm tra cú pháp các file JS chính |

---

## 15. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân thường gặp & cách xử lý |
|---|---|
| Backend báo lỗi kết nối DB | Sai `DB_*` trong `.env`, MySQL chưa chạy, hoặc chưa tạo database. Kiểm tra lại [mục 6](#6-tạo-cơ-sở-dữ-liệu). |
| Đăng nhập báo "Email chưa được đăng ký" | Chưa đăng ký tài khoản, hoặc DB khác với DB đang cấu hình. |
| Không có quyền quản trị | Tài khoản đang là `user`. Chạy `UPDATE users SET role='admin' ...` và đăng nhập lại ([mục 7](#7-tạo-tài-khoản-quản-trị-admin)). |
| Dashboard không có dữ liệu | Simulator/thiết bị chưa chạy; sai `MQTT_BROKER_URL`/`MQTT_TOPIC_ROOT`; `deviceCode` không khớp thiết bị đã tạo. |
| Thiết bị luôn offline | Không gửi heartbeat status/telemetry trong 60 giây. Kiểm tra kết nối MQTT và chu kỳ gửi. |
| Lệnh điều khiển bị `timeout` | Thiết bị không subscribe topic `/commands` hoặc không publish `/acks`; sai broker/topic/`deviceCode`; payload không đúng định dạng. |
| Frontend gọi API lỗi (CORS/404) | Backend chưa chạy ở cổng `4001`, hoặc proxy trong `frontend/vite.config.js` bị đổi. |
| Cổng đã bị chiếm | Đổi `PORT` trong `.env` (backend) và `server.port` trong `frontend/vite.config.js` (frontend). |

---

## 16. Lưu ý bảo mật

- **Không commit file `.env`** lên Git (đã có trong `.gitignore`). Không chia sẻ `JWT_SECRET`, mật khẩu DB, token MQTT/Telegram trong báo cáo, ảnh chụp hay video demo.
- **Đổi `JWT_SECRET`** sang một chuỗi ngẫu nhiên mạnh khi triển khai.
- Đối với firmware có ghi cứng thông tin MQTT trong code, **không đẩy sketch lên project Wokwi công khai** — thay bằng thông tin demo riêng.
- Cẩn thận với `database/truncate_all.sql`: **xóa toàn bộ dữ liệu**. Không chạy trên database cần giữ.

---

## Giấy phép

MIT License — tác giả: **CaoVanQuyet1304**
