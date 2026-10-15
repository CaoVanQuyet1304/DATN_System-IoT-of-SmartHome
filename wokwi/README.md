# Hướng Dẫn Mô Phỏng Mạch IoT với Wokwi VS Code Extension

## 📋 Yêu Cầu

| Công cụ | Phiên bản | Link |
|---------|-----------|------|
| VS Code | ≥ 1.85 | [code.visualstudio.com](https://code.visualstudio.com) |
| Wokwi for VS Code | latest | [marketplace.visualstudio.com](https://marketplace.visualstudio.com/items?itemName=wokwi.wokwi-vscode) |
| Arduino IDE | ≥ 2.x | [arduino.cc](https://www.arduino.cc/en/software) |
| ESP32 Board Package | ≥ 3.x | Cài qua Arduino Board Manager |

---

## 📁 Cấu Trúc Thư Mục

```
wokwi/
├── MULTI-01/          ← ESP32 + DHT22 + PIR + OLED
│   ├── diagram.json   ← Sơ đồ mạch (mở bằng Wokwi)
│   ├── wokwi.toml     ← Config cho Wokwi Extension
│   └── MULTI-01.ino   ← Firmware Arduino (cần compile trước)
│
├── AIR-01/            ← ESP32 + MQ2 (Smoke/Gas) + DHT22 + LED
│   ├── diagram.json
│   ├── wokwi.toml
│   └── AIR-01.ino
│
└── HVAC-01/           ← ESP32 + DHT22 + Relay + OLED (Hybrid)
    ├── diagram.json
    ├── wokwi.toml
    └── HVAC-01.ino
```

---

## 🚀 Các Bước Thực Hiện

### Bước 1: Cài đặt Wokwi Extension

1. Mở VS Code → Extensions (`Ctrl+Shift+X`)
2. Tìm **"Wokwi for VS Code"** → Install
3. Nhấn `F1` → gõ `Wokwi: Request a Free License` → Đăng nhập tài khoản Wokwi

### Bước 2: Compile firmware (dùng Arduino IDE)

> ⚠️ Wokwi Extension **không tự compile** — cần tạo file `.bin` và `.elf` trước

**Cài thư viện cần thiết** (Tools → Manage Libraries):
- `PubSubClient` by Nick O'Leary
- `DHT sensor library` by Adafruit
- `ArduinoJson` by Benoit Blanchon
- `Adafruit SSD1306` + `Adafruit GFX Library`

**Compile từng thiết bị:**

```
1. Mở file wokwi/MULTI-01/MULTI-01.ino trong Arduino IDE
2. Tools → Board → ESP32 Arduino → ESP32 Dev Module
3. Sketch → Export Compiled Binary (tạo file .bin)
4. Tìm file output trong thư mục sketch (thường có đuôi .ino.bin)
5. Copy file .bin và .elf vào:  wokwi/MULTI-01/build/
```

**Lặp lại cho AIR-01 và HVAC-01.**

> **Mẹo nhanh:** Dùng arduino-cli để compile từ terminal:
> ```bash
> arduino-cli compile --fqbn esp32:esp32:esp32 \
>   --output-dir wokwi/MULTI-01/build \
>   wokwi/MULTI-01/MULTI-01.ino
> ```

### Bước 3: Chạy mô phỏng trong VS Code

1. Mở thư mục project trong VS Code
2. Mở file `wokwi/MULTI-01/diagram.json`
3. Nhấn `F1` → **"Wokwi: Start Simulator"**
   — hoặc click nút ▶ xuất hiện góc trên file diagram.json
4. Simulator mở ra, firmware tự động load từ đường dẫn trong `wokwi.toml`

### Bước 4: Xem mạch kết nối MQTT thật

Khi simulator chạy, ESP32 ảo sẽ:
- Kết nối WiFi ảo `Wokwi-GUEST` (Wokwi cung cấp sẵn)
- Kết nối MQTT broker EMQX Cloud thật
- Gửi telemetry mỗi 10 giây → server Node.js nhận và lưu DB

> **Kiểm tra trên dashboard:** Mở `http://localhost:3001` → Dashboard → thấy thiết bị MULTI-01 online và có dữ liệu real-time

---

## 🔌 Sơ Đồ Mạch Nhanh

### MULTI-01 (ESP32 + DHT22 + PIR + OLED)
```
ESP32           DHT22
GPIO21  ──────  DATA   (+ 10kΩ pull-up lên 3V3)
3V3     ──────  VCC
GND     ──────  GND

ESP32           PIR HC-SR501
GPIO19  ──────  OUT
3V3     ──────  VCC
GND     ──────  GND

ESP32           OLED SSD1306 (I2C)
GPIO22  ──────  SDA
GPIO23  ──────  SCL
3V3     ──────  VCC
GND     ──────  GND
```

### AIR-01 (ESP32 + MQ-2 + DHT22 + LED cảnh báo)
```
ESP32           MQ-2
GPIO34  ──────  AOUT  (Analog – đọc nồng độ)
GPIO35  ──────  DOUT  (Digital – threshold)
5V      ──────  VCC   (MQ-2 cần 5V)
GND     ──────  GND

ESP32           LED đỏ (cảnh báo khói)
GPIO2   ──220Ω──  Anode
GND     ──────    Cathode
```

### HVAC-01 (ESP32 + DHT22 + Relay + OLED)
```
ESP32           Relay Module
GPIO12  ──────  IN
5V      ──────  VCC
GND     ──────  GND

(Relay NO/NC kết nối với thiết bị điều hoà thật trong production)
```

---

## 💡 Lưu Ý Quan Trọng

| Vấn đề | Giải thích |
|--------|-----------|
| Không cần compile nếu chỉ xem mạch | Mở `diagram.json` → Wokwi hiển thị mạch ngay, không cần firmware |
| WiFi Wokwi-GUEST | WiFi ảo do Wokwi cung cấp trong môi trường simulator, kết nối internet thật |
| TLS với EMQX Cloud | Dùng `wifiClient.setInsecure()` trong simulator để bỏ qua cert verify |
| Thay đổi sensor value | Click vào component DHT22/MQ2 trong simulator → điều chỉnh giá trị |
| HVAC-01 nhận lệnh | Gửi lệnh từ trang Control Center → Relay trong Wokwi bật/tắt thực tế |

---

## 🌐 Thay Thế: Xem Mạch Không Cần Compile

Nếu chỉ muốn **xem và chỉnh sơ đồ mạch** mà không chạy firmware:

1. Truy cập [wokwi.com](https://wokwi.com)
2. Tạo project mới → chọn **ESP32**
3. Click tab **diagram.json** → paste nội dung từ file `diagram.json`
4. Wokwi render mạch ngay lập tức, không cần account, không cần compile
