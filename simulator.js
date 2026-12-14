const mqtt = require("mqtt");
const env = require("./backend/config/env");
const { deriveDeviceToken } = require("./backend/utils/deviceEnrollment");

const topicRoot = env.mqtt.topicRoot;
const statusHeartbeatIntervalMs = 20_000;

const profiles = [
  {
    deviceCode: "MULTI-01",
    name: "Trung tâm phòng khách",
    deviceType: "sensor_node",
    description: "Trung tâm cảm biến chính cho phòng khách.",
    imageUrl: "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=300",
    components: ["ESP32", "DHT22", "BH1750", "PIR"],
    sensors: {
      temperature: { base: 26, var: 2, precision: 1 },
      humidity: { base: 62, var: 8, precision: 1 },
      lux: { base: 350, var: 150, unit: "lux", precision: 0 },
      motion: { base: 0, var: 1, type: "binary" }
    }
  },
  {
    deviceCode: "MULTI-02",
    name: "Cảm biến phòng ngủ",
    deviceType: "sensor_node",
    description: "Giám sát môi trường phòng ngủ chính.",
    imageUrl: "https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=300",
    components: ["ESP32", "DHT11", "MQ-135"],
    sensors: {
      temperature: { base: 24, var: 1, precision: 1 },
      humidity: { base: 58, var: 6, precision: 1 },
      co2: { base: 650, var: 100, unit: "ppm", precision: 0 }
    }
  },
  {
    deviceCode: "SENSOR-01",
    name: "Cảm biến phòng khách",
    deviceType: "sensor_node",
    description: "Cảm biến nhiệt độ, độ ẩm, ánh sáng cho phòng khách.",
    imageUrl: "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=300",
    components: ["DHT22", "BH1750"],
    sensors: {
      temperature: { base: 26, var: 2, precision: 1 },
      humidity: { base: 60, var: 8, precision: 1 },
      lux: { base: 400, var: 150, unit: "lux", precision: 0 }
    }
  },
  {
    deviceCode: "SENSOR-02",
    name: "Cảm biến phòng ngủ",
    deviceType: "sensor_node",
    description: "Cảm biến nhiệt độ, độ ẩm, CO2 cho phòng ngủ.",
    imageUrl: "https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=300",
    components: ["DHT11", "MQ-135"],
    sensors: {
      temperature: { base: 24, var: 1, precision: 1 },
      humidity: { base: 56, var: 5, precision: 1 },
      co2: { base: 650, var: 100, unit: "ppm", precision: 0 }
    }
  },
  {
    deviceCode: "SENSOR-03",
    name: "Cảm biến nhà bếp",
    deviceType: "sensor_node",
    description: "Cảm biến khói, gas, nhiệt độ cho nhà bếp.",
    imageUrl: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=300",
    components: ["DHT22", "MQ-2", "MQ-7"],
    sensors: {
      temperature: { base: 28, var: 3, precision: 1 },
      // Nền "không khí sạch" thấp; thỉnh thoảng vọt cao (rò rỉ gas / khói) qua spikeChance.
      smoke: { base: 15, var: 10, unit: "ppm", min: 0, max: 2000, precision: 0, spikeChance: 0.08, spikeBase: 500, spikeVar: 200 },
      gas: { base: 40, var: 25, unit: "ppm", min: 0, max: 3000, precision: 1, spikeChance: 0.08, spikeBase: 600, spikeVar: 300 }
    }
  },
  {
    deviceCode: "AIR-01",
    name: "Chất lượng không khí bếp",
    deviceType: "sensor_node",
    description: "Giám sát rò rỉ khí gas và khói trong khu vực bếp.",
    imageUrl: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=300",
    components: ["Arduino Nano", "MQ-2", "MQ-7"],
    sensors: {
      smoke: { base: 12, var: 8, unit: "ppm", min: 0, max: 2000, precision: 0, spikeChance: 0.06, spikeBase: 450, spikeVar: 250 },
      gas: { base: 30, var: 20, unit: "ppm", min: 0, max: 3000, precision: 1, spikeChance: 0.06, spikeBase: 650, spikeVar: 350 },
      co: { base: 50, var: 30, unit: "ADC", min: 0, max: 1023, precision: 0 }
    }
  },
  {
    deviceCode: "WEATHER-01",
    name: "Trạm thời tiết ngoài trời",
    deviceType: "sensor_node",
    description: "Trạm giám sát thời tiết bên ngoài.",
    imageUrl: "https://images.unsplash.com/photo-1504386106331-3e4e71712b38?auto=format&fit=crop&w=300",
    components: ["ESP8266", "BME280", "UV Sensor"],
    sensors: {
      temperature: { base: 29, var: 6, precision: 1 },
      pressure: { base: 1013, var: 8, precision: 1 },
      uv_index: { base: 5, var: 3, precision: 1 }
    }
  },
  {
    deviceCode: "SOIL-01",
    name: "Giám sát vườn",
    deviceType: "sensor_node",
    description: "Giám sát độ ẩm đất và ánh sáng môi trường trong vườn.",
    imageUrl: "https://images.unsplash.com/photo-1585336139118-ef6a67f08b79?auto=format&fit=crop&w=300",
    components: ["ESP32", "Soil Moisture Sensor", "LDR"],
    sensors: {
      soil_moisture: { base: 40, var: 15, precision: 1 },
      lux: { base: 500, var: 80, unit: "lux", min: 0, max: 7000, precision: 0 }
    }
  },
  {
    deviceCode: "ENERGY-01",
    name: "Đồng hồ điện chính",
    deviceType: "sensor_node",
    description: "Theo dõi tổng mức tiêu thụ điện của hộ gia đình.",
    imageUrl: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=300",
    components: ["PZEM-004T", "ESP32"],
    sensors: { voltage: { base: 220, var: 5 }, current: { base: 2.5, var: 1.5 }, power: { base: 550, var: 300 } }
  },
  {
    deviceCode: "TANK-01",
    name: "Mực nước bồn",
    deviceType: "sensor_node",
    description: "Cảm biến siêu âm giám sát mực nước trong bồn.",
    imageUrl: "https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=300",
    components: ["HC-SR04", "Wemos D1 Mini"],
    sensors: { water_level: { base: 75, var: 10 } }
  },
  {
    deviceCode: "LIGHT-01",
    name: "Đèn bàn thông minh",
    deviceType: "actuator",
    description: "Đèn bàn LED điều chỉnh độ sáng.",
    imageUrl: "https://images.unsplash.com/photo-1534073828943-f801091bb18c?auto=format&fit=crop&w=300",
    components: ["ESP8266", "PWM Dimmer"],
    state: { brightness: 0, status: "off" }
  },
  {
    deviceCode: "FAN-01",
    name: "Quạt thông gió",
    deviceType: "actuator",
    description: "Quạt hút cho phòng tắm và bếp.",
    imageUrl: "https://images.unsplash.com/photo-1591114251739-e932789f928a?auto=format&fit=crop&w=300",
    components: ["Relay Module", "ESP8266"],
    state: { speed: 0, status: "off" }
  },
  {
    deviceCode: "LOCK-01",
    name: "Khóa cửa thông minh",
    deviceType: "actuator",
    description: "Khóa điện tử cửa ra vào chính.",
    imageUrl: "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=300",
    components: ["Solenoid Lock", "ESP32", "RFID"],
    state: { locked: true }
  },
  {
    deviceCode: "IR-01",
    name: "Điều khiển máy lạnh",
    deviceType: "actuator",
    description: "Remote hồng ngoại đa năng cho máy điều hòa.",
    imageUrl: "https://images.unsplash.com/photo-1585336139118-ef6a67f08b79?auto=format&fit=crop&w=300",
    components: ["IR Transmitter", "ESP8266"],
    state: { target_temp: 24, mode: "cool" }
  },
  {
    deviceCode: "GATE-01",
    name: "Cửa gara",
    deviceType: "actuator",
    description: "Bộ điều khiển cửa gara tự động.",
    imageUrl: "https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=300",
    components: ["Relay", "ESP32", "Limit Switches"],
    state: { position: "closed" }
  },
  {
    deviceCode: "PUMP-01",
    name: "Máy bơm vườn",
    deviceType: "actuator",
    description: "Máy bơm tưới tiêu cho vườn.",
    imageUrl: "https://images.unsplash.com/photo-1585336139118-ef6a67f08b79?auto=format&fit=crop&w=300",
    components: ["High Power Relay", "ESP32"],
    state: { status: "off" }
  },
  {
    deviceCode: "SOUND-01",
    name: "Còi báo động thông minh",
    deviceType: "actuator",
    description: "Còi báo động an ninh độ ồn cao.",
    imageUrl: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=300",
    components: ["Siren", "ESP32", "MOSFET"],
    state: { status: "off", volume: 100 }
  },
  {
    deviceCode: "BLIND-01",
    name: "Rèm cửa thông minh",
    deviceType: "actuator",
    description: "Rèm cửa sổ tự động cho phòng khách.",
    imageUrl: "https://images.unsplash.com/photo-1534073828943-f801091bb18c?auto=format&fit=crop&w=300",
    components: ["Stepper Motor", "ESP32", "A4988 Driver"],
    state: { position: 0 }
  }
];

const clients = [];

function buildSensorUnit(sensorType, configuredUnit) {
  if (configuredUnit) return configuredUnit;
  const t = String(sensorType).toLowerCase();
  if (t.includes("temp")) return "°C";
  if (t.includes("humidity")) return "%";
  if (t.includes("pressure")) return "hPa";
  if (t.includes("lux") || t.includes("light")) return "lux";
  if (t.includes("co2")) return "ppm";
  if (t.includes("smoke") || t.includes("gas") || t === "co") return "ADC";
  if (t.includes("volume")) return "%";
  return null;
}

function buildControlUnit(controlKey) {
  const k = String(controlKey).toLowerCase();
  if (k.includes("brightness")) return "%";
  if (k.includes("speed")) return "RPM";
  if (k.includes("volume")) return "%";
  if (k.includes("position") || k.includes("level")) return "%";
  return null;
}

function buildMetadata(profile) {
  const sensors = {};
  if (profile.sensors && typeof profile.sensors === "object") {
    for (const [key, cfg] of Object.entries(profile.sensors)) {
      const base = Number(cfg.base);
      const varr = Number(cfg.var);
      const isBinary = cfg.type === "binary";
      sensors[key] = {
        sensorType: key,
        unit: buildSensorUnit(key, cfg.unit),
        min: isBinary ? 0 : (cfg.min ?? Math.max(0, base - varr)),
        max: isBinary ? 1 : (cfg.max ?? base + varr),
        precision: isBinary ? 0 : (cfg.precision ?? 2)
      };
    }
  }

  const control_capabilities = [];
  if (profile.state && typeof profile.state === "object") {
    for (const [key, val] of Object.entries(profile.state)) {
      if (typeof val === "number") {
        control_capabilities.push({
          sensorType: key,
          label: key,
          unit: buildControlUnit(key),
          min: 0,
          max: 100,
          precision: 0,
          step: 1,
          valueField: key,
          widget: "slider",
          actions: ["set_value"]
        });
      } else if (typeof val === "boolean") {
        control_capabilities.push({
          sensorType: key,
          label: key,
          unit: null,
          min: 0,
          max: 1,
          precision: 0,
          step: 1,
          valueField: key,
          widget: "slider",
          actions: ["set_value"]
        });
      }
    }
  }

  return {
    sensors,
    control_capabilities
  };
}

function randomize(config) {
  if (config.type === "binary") {
    return Math.random() > 0.8 ? 1 : 0;
  }

  // Cảm biến gas/khói: phần lớn thời gian nằm quanh nền "không khí sạch" (base),
  // thỉnh thoảng mới vọt cao mô phỏng rò rỉ khí gas / khói. Xác suất vọt và biên
  // độ vọt khai báo riêng qua spikeChance / spikeBase / spikeVar.
  let center = config.base;
  let spread = config.var;
  if (config.spikeChance && Math.random() < config.spikeChance) {
    center = config.spikeBase ?? config.base;
    spread = config.spikeVar ?? config.var;
  }

  const value = center + (Math.random() * spread * 2 - spread);
  const boundedValue = Math.min(config.max ?? Infinity, Math.max(config.min ?? 0, value));
  return Number(boundedValue.toFixed(config.precision ?? 2));
}

function createDeviceClient(profile) {
  const metadata = buildMetadata(profile);
  const token = profile.token;
  let heartbeatTimer;
  const client = mqtt.connect(env.mqtt.brokerUrl, {
    clientId: `sim-${profile.deviceCode}`,
    username: env.mqtt.username || undefined,
    password: env.mqtt.password || undefined,
    reconnectPeriod: 10000,
    will: {
      topic: `${topicRoot}/devices/${profile.deviceCode}/status`,
      payload: JSON.stringify({
        status: "offline",
        deviceType: profile.deviceType,
        components: metadata,
        timestamp: new Date().toISOString(),
        token
      }),
      qos: 1,
      retain: false
    }
  });

  client.on("connect", () => {
    console.log(`[SIM] ${profile.deviceCode} (${profile.deviceType}) connected`);
    client.subscribe(`${topicRoot}/devices/${profile.deviceCode}/commands`);
    const publishOnlineStatus = () => {
      client.publish(
        `${topicRoot}/devices/${profile.deviceCode}/status`,
        JSON.stringify({
          status: "online",
          deviceType: profile.deviceType,
          components: metadata,
          timestamp: new Date().toISOString(),
          token
        }),
        { qos: 1, retain: false }
      );
    };
    publishOnlineStatus();
    clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(publishOnlineStatus, statusHeartbeatIntervalMs);
  });

  client.on("close", () => clearInterval(heartbeatTimer));

  client.on("message", (topic, message) => {
    try {
      const payload = JSON.parse(message.toString());
      console.log(`[SIM] ${profile.deviceCode} nhận lệnh:`, payload.action);
      
      if (profile.deviceType === "actuator" || profile.deviceType === "hybrid") {
        profile.state = { ...profile.state, ...payload.payload };
      }

      const ackTopic = payload.ackTopic || `${topicRoot}/devices/${profile.deviceCode}/acks`;
      setTimeout(() => {
        client.publish(
          ackTopic,
          JSON.stringify({
            commandId: payload.commandId || payload.command_id,
            command_id: payload.commandId || payload.command_id,
            action: payload.action,
            status: "acked",
            deviceCode: profile.deviceCode,
            state: profile.state || null,
            timestamp: new Date().toISOString(),
            token
          }),
          { qos: 1 }
        );
      }, 300);
    } catch (err) {
      console.error(`[SIM] Lỗi phân tích lệnh cho ${profile.deviceCode}`);
    }
  });

  // Gửi telemetry cho sensor_node VÀ hybrid
  if (profile.deviceType === "sensor_node" || profile.deviceType === "hybrid") {
    // Offset ngẫu nhiên ban đầu để tránh tất cả thiết bị gửi cùng lúc
    const initialDelay = Math.floor(Math.random() * 4000);
    setTimeout(() => {
      const sendTelemetry = () => {
        if (!client.connected) {
          setTimeout(sendTelemetry, 5000);
          return;
        }
        const telemetry = {
          deviceCode: profile.deviceCode,
          timestamp: new Date().toISOString(),
          token
        };
        for (const [key, config] of Object.entries(profile.sensors)) {
          telemetry[key] = randomize(config);
        }
        // Hybrid: gửi kèm state hiện tại để server biết thiết bị đang ở chế độ nào
        if (profile.deviceType === "hybrid" && profile.state) {
          telemetry._state = profile.state;
        }
        client.publish(
          `${topicRoot}/devices/${profile.deviceCode}/telemetry`,
          JSON.stringify(telemetry),
          { qos: 0 }
        );
        setTimeout(sendTelemetry, 5000); // recursive setTimeout tránh drift
      };
      sendTelemetry();
    }, initialDelay);
  }

  clients.push({ client, profile, metadata });
}

// Token danh tính được dẫn xuất từ mã thiết bị theo khoá "nhà máy" nên trùng
// khớp với token trong DB và firmware — thiết bị chỉ cần cắm điện là chạy,
// server tự thêm thiết bị chính hãng vào hệ thống ở lần kết nối đầu tiên.
function shutdown() {
  console.log("\n[SIM] Đang tắt máy giả lập...");
  const shutdownTimeout = setTimeout(() => {
    console.error("[SIM] Không thể xác nhận ngắt kết nối MQTT đúng hạn.");
    clients.forEach(({ client }) => client.end(true));
    process.exit(1);
  }, 5000);

  Promise.all(clients.map(({ client, profile, metadata }) => new Promise((resolve) => {
    if (!client.connected) {
      client.end(true, {}, resolve);
      return;
    }

    client.publish(
      `${topicRoot}/devices/${profile.deviceCode}/status`,
      JSON.stringify({
        status: "offline",
        deviceType: profile.deviceType,
        components: metadata,
        timestamp: new Date().toISOString(),
        token: profile.token
      }),
      { qos: 1, retain: false },
      (error) => {
        if (error) {
          console.error(`[SIM] Không gửi được trạng thái offline cho ${profile.deviceCode}:`, error.message);
        }
        client.end(false, {}, resolve);
      }
    );
  }))).then(() => {
    clearTimeout(shutdownTimeout);
    process.exit(0);
  });
}

if (require.main === module) {
  for (const profile of profiles) {
    profile.token = deriveDeviceToken(profile.deviceCode);
    createDeviceClient(profile);
  }
  console.log(`[SIM] Đã khởi động ${profiles.length} thiết bị giả lập với token danh tính dẫn xuất.`);
  process.on("SIGINT", shutdown);
}

module.exports = { profiles, buildMetadata, buildSensorUnit, randomize };
