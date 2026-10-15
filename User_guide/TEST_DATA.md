# 🧪 Dữ Liệu Mẫu Test Form CRUD

> File này chứa dữ liệu test cho tất cả form nhập liệu trong hệ thống. Copy paste giá trị vào form để test.

---

## 📋 Mục Lục

1. [Devices - Quản lý thiết bị](#1-devices---quản-lý-thiết-bị)
2. [Rules - Luật tự động hóa](#2-rules---luật-tự-động-hóa)
3. [Schedules - Lịch trình](#3-schedules---lịch-trình)
4. [Users - Quản lý người dùng](#4-users---quản-lý-người-dùng)
5. [Settings - Cài đặt hệ thống](#5-settings---cài-đặt-hệ-thống)
6. [Control - Điều khiển thiết bị](#6-control---điều-khiển-thiết-bị)

---

## 1. Devices - Quản lý thiết bị

### 1.1. Thêm thiết bị Sensor (Form Create Device)

```json
{
  "deviceCode": "TEST-SENSOR-01",
  "name": "Cảm biến phòng thử nghiệm",
  "location": "Phòng Lab - Tầng 3",
  "description": "Thiết bị test nhiệt độ và độ ẩm cho phòng thí nghiệm",
  "deviceType": "sensor",
  "components": {
    "sensors": [
      { "id": "temp_01", "name": "Nhiệt độ", "type": "temperature", "unit": "°C" },
      { "id": "humi_01", "name": "Độ ẩm", "type": "humidity", "unit": "%" },
      { "id": "light_01", "name": "Ánh sáng", "type": "light", "unit": "lux" }
    ]
  },
  "batteryLevel": 85,
  "powerStatus": "Battery",
  "firmwareVersion": "v2.1.0",
  "ipAddress": "192.168.1.150",
  "macAddress": "AA:BB:CC:DD:EE:01"
}
```

### 1.2. Thêm thiết bị Actuator (Bật/tắt)

```json
{
  "deviceCode": "TEST-LIGHT-01",
  "name": "Đèn test phòng họp",
  "location": "Phòng họp A - Tầng 2",
  "description": "Đèn LED thông minh điều khiển qua relay",
  "deviceType": "actuator",
  "components": {
    "actuators": [
      { "id": "relay_main", "name": "Relay chính", "type": "relay" }
    ],
    "pwmChannels": [
      { "id": "brightness", "name": "Độ sáng", "minValue": 0, "maxValue": 100, "unit": "%" }
    ]
  },
  "powerStatus": "AC",
  "firmwareVersion": "v1.5.2",
  "ipAddress": "192.168.1.151",
  "macAddress": "AA:BB:CC:DD:EE:02"
}
```

### 1.3. Thêm thiết bị Hybrid (Sensor + Actuator)

```json
{
  "deviceCode": "TEST-HVAC-01",
  "name": "Điều hòa phòng test",
  "location": "Phòng server - Tầng 1",
  "description": "Điều hòa thông minh với cảm biến nhiệt độ tích hợp",
  "deviceType": "hybrid",
  "components": {
    "sensors": [
      { "id": "room_temp", "name": "Nhiệt độ phòng", "type": "temperature", "unit": "°C" }
    ],
    "actuators": [
      { "id": "ac_power", "name": "Nguồn điều hòa", "type": "relay" },
      { "id": "ac_mode", "name": "Chế độ", "type": "relay" }
    ],
    "pwmChannels": [
      { "id": "target_temp", "name": "Nhiệt độ đặt", "minValue": 16, "maxValue": 30, "unit": "°C" }
    ]
  },
  "powerStatus": "AC",
  "firmwareVersion": "v3.0.1",
  "ipAddress": "192.168.1.152",
  "macAddress": "AA:BB:CC:DD:EE:03"
}
```

### 1.4. Chỉnh sửa thiết bị (Form Update)

```json
{
  "name": "Cảm biến phòng thử nghiệm (Đã cập nhật)",
  "location": "Phòng Lab Đổi Chỗ - Tầng 4",
  "description": "Đã di chuyển thiết bị lên tầng 4, thêm cảm biến áp suất",
  "batteryLevel": 72,
  "powerStatus": "AC",
  "firmwareVersion": "v2.2.0",
  "isActive": true
}
```

---

## 2. Rules - Luật tự động hóa

### 2.1. Rule 1: Bật đèn khi trời tối

| Field | Giá trị |
|-------|---------|
| Tên | Tự động bật đèn khi trời tối |
| Mô tả | Khi cảm biến ánh sáng phát hiện < 100 lux, tự động bật đèn phòng khách |
| Thiết bị kích hoạt | SENSOR-01 (chọn từ dropdown) |
| Loại dữ liệu kích hoạt | light |
| Điều kiện | < (nhỏ hơn) |
| Ngưỡng | 100 |
| Thiết bị thực hiện | ACT-01 (Đèn thông minh) |
| Hành động | turn_on |
| Payload | `{"state": "on", "brightness": 80}` |
| Kích hoạt | ✅ Bật |

### 2.2. Rule 2: Tắt đèn khi đủ sáng

| Field | Giá trị |
|-------|---------|
| Tên | Tắt đèn khi đủ sáng tự nhiên |
| Mô tả | Khi ánh sáng > 300 lux, tự động tắt đèn để tiết kiệm điện |
| Thiết bị kích hoạt | SENSOR-01 |
| Loại dữ liệu kích hoạt | light |
| Điều kiện | > (lớn hơn) |
| Ngưỡng | 300 |
| Thiết bị thực hiện | ACT-01 |
| Hành động | turn_off |
| Payload | `{"state": "off"}` |
| Kích hoạt | ✅ Bật |

### 2.3. Rule 3: Bật quạt khi nóng

| Field | Giá trị |
|-------|---------|
| Tên | Bật quạt thông gió khi nhiệt độ cao |
| Mô tả | Khi nhiệt độ nhà bếp > 30°C, tự động bật quạt thông gió |
| Thiết bị kích hoạt | SENSOR-03 (Nhà bếp) |
| Loại dữ liệu kích hoạt | temperature |
| Điều kiện | > (lớn hơn) |
| Ngưỡng | 30 |
| Thiết bị thực hiện | ACT-02 (Quạt thông gió) |
| Hành động | turn_on |
| Payload | `{"speed": 70}` |
| Kích hoạt | ✅ Bật |

### 2.4. Rule 4: Cảnh báo khói khẩn cấp

| Field | Giá trị |
|-------|---------|
| Tên | Cảnh báo và xử lý khi phát hiện khói |
| Mô tả | Khi phát hiện khói > 50ppm, bật quạt hút khói và gửi cảnh báo |
| Thiết bị kích hoạt | SENSOR-03 (Nhà bếp) |
| Loại dữ liệu kích hoạt | smoke |
| Điều kiện | > (lớn hơn) |
| Ngưỡng | 50 |
| Thiết bị thực hiện | ACT-02 (Quạt thông gió) |
| Hành động | turn_on |
| Payload | `{"speed": 100}` |
| Kích hoạt | ✅ Bật |

### 2.5. Rule 5: Điều chỉnh độ sáng theo ánh sáng

| Field | Giá trị |
|-------|---------|
| Tên | Chỉnh độ sáng đèn theo ánh sáng môi trường |
| Mô tả | Tự động dim đèn khi có ánh sáng tự nhiên |
| Thiết bị kích hoạt | SENSOR-01 |
| Loại dữ liệu kích hoạt | light |
| Điều kiện | < |
| Ngưỡng | 200 |
| Thiết bị thực hiện | ACT-01 |
| Hành động | set_value |
| Payload | `{"brightness": 60}` |
| Kích hoạt | ✅ Bật |

---

## 3. Schedules - Lịch trình

### 3.1. Schedule 1: Tắt đèn ban đêm

| Field | Giá trị |
|-------|---------|
| Tên | Tắt đèn ban đêm |
| Mô tả | Tự động tắt đèn phòng khách lúc 22:00 hàng ngày |
| Biểu thức Cron | `0 22 * * *` |
| Thiết bị thực hiện | ACT-01 |
| Hành động | turn_off |
| Payload | `{"state": "off"}` |
| Kích hoạt | ✅ Bật |

**Giải thích Cron:** `0 22 * * *`
- Phút 0, Giờ 22, Mọi ngày, Mọi tháng, Mọi thứ

### 3.2. Schedule 2: Bật đèn buổi sáng

| Field | Giá trị |
|-------|---------|
| Tên | Bật đèn buổi sáng các ngày trong tuần |
| Mô tả | Tự động bật đèn lúc 6:00 sáng T2-T6 |
| Biểu thức Cron | `0 6 * * 1-5` |
| Thiết bị thực hiện | ACT-01 |
| Hành động | turn_on |
| Payload | `{"state": "on", "brightness": 50}` |
| Kích hoạt | ✅ Bật |

**Giải thích Cron:** `0 6 * * 1-5`
- Phút 0, Giờ 6, Mọi ngày, Mọi tháng, Thứ 2 đến Thứ 6

### 3.3. Schedule 3: Tắt máy lạnh khi đi làm

| Field | Giá trị |
|-------|---------|
| Tên | Tắt máy lạnh khi đi làm |
| Mô tả | Tự động tắt máy lạnh lúc 8:00 sáng các ngày trong tuần |
| Biểu thức Cron | `0 8 * * 1-5` |
| Thiết bị thực hiện | ACT-03 (Máy lạnh) |
| Hành động | turn_off |
| Payload | `{"state": "off"}` |
| Kích hoạt | ✅ Bật |

### 3.4. Schedule 4: Bật máy lạnh trước khi về

| Field | Giá trị |
|-------|---------|
| Tên | Bật máy lạnh trước khi về nhà |
| Mô tả | Tự động bật máy lạnh lúc 17:30 chiều T2-T6 để làm mát phòng trước |
| Biểu thức Cron | `30 17 * * 1-5` |
| Thiết bị thực hiện | ACT-03 |
| Hành động | turn_on |
| Payload | `{"target_temp": 24, "mode": "cool"}` |
| Kích hoạt | ❌ Tắt (demo toggle) |

### 3.5. Schedule 5: Chạy cuối tuần

| Field | Giá trị |
|-------|---------|
| Tên | Chế độ tiết kiệm cuối tuần |
| Mô tả | Tắt tất cả thiết bị vào 23:00 thứ 7 và CN |
| Biểu thức Cron | `0 23 * * 0,6` |
| Thiết bị thực hiện | ACT-01 |
| Hành động | turn_off |
| Payload | `{"state": "off"}` |
| Kích hoạt | ✅ Bật |

**Giải thích Cron:** `0 23 * * 0,6`
- Phút 0, Giờ 23, Mọi ngày, Mọi tháng, Chủ nhật (0) và Thứ 7 (6)

### 3.6. Bảng tham khảo Cron

| Pattern | Ý nghĩa |
|---------|---------|
| `*/5 * * * *` | Mỗi 5 phút |
| `0 * * * *` | Mỗi giờ, phút 0 |
| `0 0 * * *` | Mỗi ngày lúc 00:00 |
| `0 6 * * 1-5` | 6:00 AM, thứ 2-6 |
| `0 22 * * *` | 10:00 PM mỗi ngày |
| `0 0 * * 0` | Mỗi Chủ nhật lúc midnight |
| `0 0 1 * *` | Ngày 1 mỗi tháng |

---

## 4. Users - Quản lý người dùng

### 4.1. Tạo Admin mới

| Field | Giá trị |
|-------|---------|
| Email | `admin2@company.com` |
| Mật khẩu | `Admin@123456` |
| Xác nhận mật khẩu | `Admin@123456` |
| Họ tên | `Lê Thị Quản Trị` |
| Số điện thoại | `0909123456` |
| Phòng ban | IT Administrator |
| Vai trò | admin |
| Trạng thái | Hoạt động |

### 4.2. Tạo User/Operator

| Field | Giá trị |
|-------|---------|
| Email | `operator@company.com` |
| Mật khẩu | `Op123456!` |
| Xác nhận mật khẩu | `Op123456!` |
| Họ tên | `Nguyễn Văn Vận Hành` |
| Số điện thoại | `0909988776` |
| Phòng ban | Operations |
| Vai trò | operator |
| Trạng thái | Hoạt động |

### 4.3. Tạo User bị vô hiệu hóa

| Field | Giá trị |
|-------|---------|
| Email | `temp@contractor.com` |
| Mật khẩu | `TempPass123` |
| Xác nhận mật khẩu | `TempPass123` |
| Họ tên | `Trần Thị Tạm` |
| Số điện thoại | `0909112233` |
| Phòng ban | Contractor |
| Vai trò | user |
| Trạng thái | Bị khóa |

### 4.4. Chỉnh sửa user (Update)

```json
{
  "fullName": "Nguyễn Văn Vận Hành (Đã cập nhật)",
  "phone": "0911223344",
  "department": "Monitoring Team",
  "role": "operator",
  "isActive": true
}
```

---

## 5. Settings - Cài đặt hệ thống

### 5.1. Tab Ngưỡng Cảnh Báo (Thresholds)

#### Cảnh báo nhiệt độ:

| Cấp độ | Ngưỡng |
|--------|--------|
| Warning | 35°C |
| Critical | 40°C |

#### Cảnh báo độ ẩm:

| Cấp độ | Ngưỡng |
|--------|--------|
| Warning thấp | 30% |
| Warning cao | 80% |
| Critical cao | 90% |

#### Cảnh báo khói/gas:

| Cấp độ | Ngưỡng |
|--------|--------|
| Warning | 50 ppm |
| Critical | 80 ppm |

#### Cảnh báo pin:

| Cấp độ | Ngưỡng |
|--------|--------|
| Warning | 20% |
| Critical | 10% |

#### Thời gian chờ giữa các cảnh báo:

| Thiết lập | Giá trị |
|-----------|---------|
| Cooldown | 300 giây (5 phút) |

### 5.2. Tab Thông Báo (Notifications)

#### Email Settings:

| Field | Giá trị test |
|-------|--------------|
| Bật thông báo email | ✅ |
| Email nhận cảnh báo | `admin@company.com` |
| Tần suất gửi email | immediate (ngay lập tức) |
| Cảnh báo thiết bị offline | ✅ |
| Cảnh báo thiết bị online | ❌ |

#### Telegram Settings:

| Field | Giá trị test |
|-------|--------------|
| Bật thông báo Telegram | ✅ |
| Bot Token | `123456789:ABCdefGHIjklMNOpqrsTUVwxyz` |
| Chat ID | `-1001234567890` |
| Test message | `🧪 Test thông báo từ hệ thống IoT` |

#### Giờ yên tĩnh (Quiet Hours):

| Field | Giá trị |
|-------|---------|
| Bật giờ yên tĩnh | ✅ |
| Bắt đầu | 22:00 |
| Kết thúc | 07:00 |
| Ngày áp dụng | Thứ 2, Thứ 3, Thứ 4, Thứ 5, Thứ 6 |

### 5.3. Tab Hệ thống (System)

| Field | Giá trị |
|-------|---------|
| Tên hệ thống | Smart IoT Monitoring System |
| Ngôn ngữ | Tiếng Việt |
| Múi giờ | Asia/Ho_Chi_Minh (UTC+7) |
| Định dạng ngày | DD/MM/YYYY |
| Định dạng giờ | 24h |

### 5.4. Tab Kết nối (Connection)

| Field | Giá trị |
|-------|---------|
| MQTT Broker | broker.emqx.io |
| Port | 1883 |
| Topic Root | iot |
| Client ID | backend-test-server |
| Keep Alive | 60 giây |

---

## 6. Control - Điều khiển thiết bị

### 6.1. Điều khiển đèn (ACT-01)

#### Bật đèn:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Đèn phòng khách | Bật | on |
| Độ sáng | Điều chỉnh | 80% |

#### Tắt đèn:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Đèn phòng khách | Tắt | off |

#### Đổi màu LED (nếu có):

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Đèn RGB | Chọn màu | #FF5733 (đỏ cam) |
| Hoặc | Chọn màu | #33FF57 (xanh lá) |
| Hoặc | Chọn màu | #3357FF (xanh dương) |

### 6.2. Điều khiển quạt (ACT-02)

#### Bật quạt tốc độ thấp:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Quạt thông gió | set_value | `{"speed": 30}` |

#### Bật quạt tốc độ cao:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Quạt thông gió | set_value | `{"speed": 100}` |

#### Tắt quạt:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Quạt thông gió | turn_off | - |

### 6.3. Điều khiển máy lạnh (ACT-03)

#### Bật máy lạnh chế độ mát:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Máy lạnh | turn_on | - |
| Chế độ | set_mode | cool |
| Nhiệt độ đặt | set_value | 24°C |

#### Bật máy lạnh chế độ quạt:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Máy lạnh | turn_on | - |
| Chế độ | set_mode | fan |
| Tốc độ quạt | set_fan_speed | medium |

#### Tắt máy lạnh:

| Thiết bị | Hành động | Giá trị |
|----------|-----------|---------|
| Máy lạnh | turn_off | - |

### 6.4. Đặt lịch/timer

#### Timer tắt sau 30 phút:

| Thiết bị | Hành động | Thời gian |
|----------|-----------|-----------|
| Đèn phòng khách | Tắt sau | 30 phút |

#### Timer bật lúc 19:00:

| Thiết bị | Hành động | Thời gian |
|----------|-----------|-----------|
| Đèn phòng khách | Bật vào lúc | 19:00 hôm nay |

---

## 7. Alerts - Xử lý cảnh báo

### 7.1. Các trạng thái cảnh báo test

| Trạng thái | Hành động |
|------------|-----------|
| New | Nhận cảnh báo mới |
| Acknowledged | Click "Đã nhận" - xác nhận đã xem |
| Resolved | Click "Đã xử lý" - đánh dấu hoàn thành |

### 7.2. Mẫu cảnh báo có sẵn sau seed

| Thiết bị | Loại | Mức độ | Trạng thái |
|----------|------|--------|------------|
| SENSOR-01 | Nhiệt độ cao | Critical | New |
| SENSOR-02 | Độ ẩm thấp | Warning | Acknowledged |
| SENSOR-03 | Khói | Critical | New |
| ACT-03 | Mất kết nối | Warning | Resolved |

---

## 8. API Test Data (cho Postman/curl)

### 8.1. Tạo device qua API

```bash
curl -X POST http://localhost:3001/api/devices \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "deviceCode": "API-TEST-01",
    "name": "Thiết bị test API",
    "location": "Phòng test API",
    "deviceType": "sensor",
    "components": {
      "sensors": [
        { "id": "temp_test", "name": "Nhiệt độ", "type": "temperature", "unit": "°C" }
      ]
    }
  }'
```

### 8.2. Tạo rule qua API

```bash
curl -X POST http://localhost:3001/api/rules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "Rule test API",
    "triggerDeviceId": 1,
    "triggerDataType": "temperature",
    "conditionOp": ">",
    "threshold": 35,
    "actionDeviceId": 2,
    "actionPayload": { "action": "turn_on" }
  }'
```

### 8.3. Tạo schedule qua API

```bash
curl -X POST http://localhost:3001/api/schedules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "Schedule test API",
    "cronExpression": "0 12 * * *",
    "actionDeviceId": 1,
    "actionPayload": { "action": "turn_off" }
  }'
```

---

## 9. Checklist Test CRUD

### ✅ Devices
- [ ] Create: Thêm thiết bị mới
- [ ] Read: Xem danh sách và chi tiết
- [ ] Update: Sửa tên, vị trí, mô tả
- [ ] Delete: Xóa thiết bị
- [ ] Toggle: Bật/tắt active status

### ✅ Rules
- [ ] Create: Tạo rule mới
- [ ] Read: Xem danh sách rules
- [ ] Update: Sửa điều kiện, ngưỡng
- [ ] Delete: Xóa rule
- [ ] Toggle: Bật/tắt rule

### ✅ Schedules
- [ ] Create: Tạo lịch mới
- [ ] Read: Xem danh sách schedules
- [ ] Update: Sửa cron expression
- [ ] Delete: Xóa lịch
- [ ] Toggle: Bật/tắt schedule

### ✅ Users (Admin only)
- [ ] Create: Tạo user mới
- [ ] Read: Xem danh sách users
- [ ] Update: Sửa thông tin, role
- [ ] Delete: Xóa user
- [ ] Toggle: Khóa/mở khóa tài khoản

### ✅ Settings
- [ ] Save: Ngưỡng cảnh báo
- [ ] Save: Cài đặt thông báo
- [ ] Save: Cài đặt hệ thống
- [ ] Test: Gửi test Telegram message

### ✅ Control
- [ ] Turn on/off: Bật/tắt thiết bị
- [ ] Set value: Điều chỉnh giá trị (brightness, speed, temp)
- [ ] Set mode: Đổi chế độ (cool/heat/fan)
- [ ] Timer: Đặt lịch tự động

### ✅ Alerts
- [ ] Acknowledge: Xác nhận cảnh báo
- [ ] Resolve: Đánh dấu đã xử lý
- [ ] View: Xem chi tiết cảnh báo

---

## 📝 Ghi chú

> **Lưu ý quan trọng khi test:**
> 
> 1. Sau khi chạy `npm run seed`, dữ liệu mẫu đã có sẵn
> 2. Để có dữ liệu real-time, chạy thêm `npm run simulate`
> 3. Các deviceCode phải là duy nhất (không trùng)
> 4. Cron expression có thể test trước tại: https://crontab.guru/
> 5. Test Telegram cần Bot Token và Chat ID hợp lệ
> 6. Rules cần có thiết bị trigger và action device tồn tại trong DB
