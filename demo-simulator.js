const mqtt = require("mqtt");
const readline = require("readline");
const env = require("./backend/config/env");
const { getDeviceToken } = require("./backend/utils/simulatorAuth");

const topicRoot = env.mqtt.topicRoot;
const telemetryIntervalMs = 3000;
const statusHeartbeatIntervalMs = 20_000;
const sensorValues = {
  temperature: 24,
  humidity: 55,
  lux: 320,
  motion: 0
};
const sensorBounds = {
  temperature: [18, 35],
  humidity: [30, 80],
  lux: [0, 10000],
  motion: [0, 1]
};
const actuatorState = {
  status: "OFF",
  brightness: 0,
  color: "#ffffff",
  mode: "manual"
};
const clients = [];
let sensorClient;
let telemetryTimer;
let terminal;
let shuttingDown = false;

const devices = [
  {
    deviceCode: "DEMO-SENSOR-01",
    deviceType: "sensor_node",
    components: {
      sensors: {
        temperature: { sensorType: "temperature", unit: "°C", min: 18, max: 35, precision: 1 },
        humidity: { sensorType: "humidity", unit: "%", min: 30, max: 80, precision: 1 },
        lux: { sensorType: "lux", unit: "lux", min: 0, max: 10000, precision: 0 },
        motion: { sensorType: "motion", unit: null, min: 0, max: 1, precision: 0 }
      }
    }
  },
  {
    deviceCode: "DEMO-ACTUATOR-01",
    deviceType: "actuator",
    components: {
      controls: [{ type: "light", actuatorCount: 1, pwmCount: 1 }],
      actuators: [{ channel: 1, label: "Đèn demo", state: "OFF" }],
      pwmChannels: [{ channel: 1, label: "Độ sáng", value: 0 }]
    }
  }
];

function deviceTopic(deviceCode, channel) {
  return `${topicRoot}/devices/${deviceCode}/${channel}`;
}

function publishTelemetry(client) {
  if (!client.connected) {
    return;
  }

  const telemetry = {
    deviceCode: devices[0].deviceCode,
    timestamp: new Date().toISOString(),
    token: getDeviceToken(devices[0].deviceCode),
    ...sensorValues
  };
  client.publish(deviceTopic(devices[0].deviceCode, "telemetry"), JSON.stringify(telemetry), { qos: 1 });
  console.log(`[DEMO] Sensor gửi telemetry: ${JSON.stringify(sensorValues)}`);
}

function setOutput(payload) {
  if (Number(payload.channel) !== 1 || !["ON", "OFF"].includes(String(payload.state).toUpperCase())) {
    return false;
  }

  actuatorState.status = String(payload.state).toUpperCase();
  if (actuatorState.status === "OFF") {
    actuatorState.brightness = 0;
  } else if (actuatorState.brightness === 0) {
    actuatorState.brightness = 100;
  }
  return true;
}

function applyCommand(command) {
  if (!command || typeof command !== "object") {
    return false;
  }

  const payload = command.payload && typeof command.payload === "object" ? command.payload : {};

  switch (command.action) {
    case "setOutput":
      return setOutput(payload);
    case "turn_on":
      actuatorState.status = "ON";
      actuatorState.brightness = actuatorState.brightness || 100;
      return true;
    case "turn_off":
      actuatorState.status = "OFF";
      actuatorState.brightness = 0;
      return true;
    case "setPWM":
    case "set_value": {
      const value = Number(payload.value ?? command.value);
      if (Number(payload.channel ?? 1) !== 1 || !Number.isFinite(value)) {
        return false;
      }
      actuatorState.brightness = Math.max(0, Math.min(100, value));
      actuatorState.status = actuatorState.brightness > 0 ? "ON" : "OFF";
      return true;
    }
    case "setColor":
      actuatorState.color = String(payload.color || actuatorState.color);
      return true;
    case "setMode":
      actuatorState.mode = String(payload.mode || actuatorState.mode);
      return true;
    case "refresh":
    case "restart":
      return true;
    default:
      return false;
  }
}

function handleCommand(client, message) {
  let command;
  try {
    command = JSON.parse(message.toString());
  } catch (error) {
    console.error("[DEMO] Bỏ qua lệnh MQTT không phải JSON:", error.message);
    return;
  }
  if (!command || typeof command !== "object" || Array.isArray(command)) {
    console.error("[DEMO] Bỏ qua lệnh MQTT có cấu trúc không hợp lệ.");
    return;
  }

  const handled = applyCommand(command);
  const commandId = command.commandId || command.command_id;
  const ackTopic = command.ackTopic || deviceTopic(devices[1].deviceCode, "acks");
  const ack = {
    commandId,
    command_id: commandId,
    action: command.action,
    status: handled ? "acked" : "failed",
    deviceCode: devices[1].deviceCode,
    state: { ...actuatorState },
    timestamp: new Date().toISOString(),
    token: getDeviceToken(devices[1].deviceCode)
  };
  if (!handled) {
    ack.error = `Hành động không hỗ trợ hoặc payload không hợp lệ: ${command.action}`;
  }

  setTimeout(() => {
    client.publish(ackTopic, JSON.stringify(ack), { qos: 1 }, (error) => {
      if (error) {
        console.error(`[DEMO] Không gửi được ACK ${commandId || ""}:`, error.message);
        return;
      }
      console.log(`[DEMO] Actuator ${command.action}: ${handled ? "OK" : "FAILED"}; trạng thái ${JSON.stringify(actuatorState)}`);
    });
  }, 300);
}

function createDeviceClient(device) {
  const token = getDeviceToken(device.deviceCode);
  let heartbeatTimer;
  const client = mqtt.connect(env.mqtt.brokerUrl, {
    clientId: `demo-${device.deviceCode}-${process.pid}`,
    username: env.mqtt.username || undefined,
    password: env.mqtt.password || undefined,
    reconnectPeriod: 3000,
    will: {
      topic: deviceTopic(device.deviceCode, "status"),
      payload: JSON.stringify({ status: "offline", deviceType: device.deviceType, token }),
      qos: 1,
      retain: false
    }
  });
  const statusTopic = deviceTopic(device.deviceCode, "status");
  const publishOnlineStatus = () => {
    client.publish(
      statusTopic,
      JSON.stringify({
        status: "online",
        deviceType: device.deviceType,
        components: device.components,
        timestamp: new Date().toISOString(),
        token
      }),
      { qos: 1, retain: false }
    );
  };
  client.statusTopic = statusTopic;
  client.device = device;

  client.on("connect", () => {
    console.log(`[DEMO] ${device.deviceCode} đã kết nối ${env.mqtt.brokerUrl}`);
    publishOnlineStatus();
    clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(publishOnlineStatus, statusHeartbeatIntervalMs);

    if (device.deviceCode === devices[0].deviceCode) {
      publishTelemetry(client);
    } else {
      client.subscribe(deviceTopic(device.deviceCode, "commands"), (error) => {
        if (error) {
          console.error(`[DEMO] Không subscribe được lệnh cho ${device.deviceCode}:`, error.message);
        }
      });
    }
  });

  client.on("message", (_topic, message) => handleCommand(client, message));
  client.on("error", (error) => {
    console.error(`[DEMO] MQTT ${device.deviceCode}:`, error.message);
  });
  client.on("close", () => clearInterval(heartbeatTimer));
  clients.push(client);
  return client;
}

function setSensorValue(key, rawValue) {
  const value = Number(rawValue);
  if (!Number.isFinite(value)) {
    console.log("[DEMO] Giá trị cần là số.");
    return;
  }

  const bounds = sensorBounds[key];
  if (!bounds || value < bounds[0] || value > bounds[1]) {
    console.log("[DEMO] Hợp lệ: temp 18-35 °C, humidity 30-80 %, lux 0-10000, motion 0 hoặc 1.");
    return false;
  }

  sensorValues[key] = key === "motion" || key === "lux" ? Math.round(value) : value;
  if (sensorClient) {
    publishTelemetry(sensorClient);
  }
  return true;
}

function showHelp() {
  console.log([
    "[DEMO] Lệnh terminal:",
    "  temp 28       đặt nhiệt độ cảm biến (18-35 °C)",
    "  humidity 60   đặt độ ẩm (30-80 %)",
    "  lux 800       đặt ánh sáng (0-10000 lux)",
    "  motion 1      có chuyển động (0 hoặc 1)",
    "  state         xem dữ liệu cảm biến và trạng thái đèn",
    "  help          xem hướng dẫn",
    "  exit          dừng simulator"
  ].join("\n"));
}

function shutdown() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  if (telemetryTimer) {
    clearInterval(telemetryTimer);
  }
  if (terminal) {
    terminal.close();
  }
  const shutdownTimeout = setTimeout(() => {
    console.error("[DEMO] Không thể xác nhận ngắt kết nối MQTT đúng hạn.");
    clients.forEach((client) => client.end(true));
    process.exit(1);
  }, 5000);

  Promise.all(clients.map((client) => new Promise((resolve) => {
    if (!client.connected) {
      client.end(true, {}, resolve);
      return;
    }

    client.publish(
      client.statusTopic,
      JSON.stringify({
        status: "offline",
        deviceType: client.device.deviceType,
        components: client.device.components,
        timestamp: new Date().toISOString(),
        token: getDeviceToken(client.device.deviceCode)
      }),
      { qos: 1, retain: false },
      (error) => {
        if (error) {
          console.error(`[DEMO] Không gửi được trạng thái offline cho ${client.device.deviceCode}:`, error.message);
        }
        client.end(false, {}, resolve);
      }
    );
  }))).then(() => {
    clearTimeout(shutdownTimeout);
    process.exit(0);
  });
}

function startSimulator() {
  // Token danh tính được dẫn xuất tự động từ mã thiết bị, nên thiết bị chính
  // hãng sẽ được server tự thêm vào hệ thống ở lần kết nối đầu tiên.
  sensorClient = createDeviceClient(devices[0]);
  createDeviceClient(devices[1]);
  telemetryTimer = setInterval(() => publishTelemetry(sensorClient), telemetryIntervalMs);
  terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  terminal.on("line", (line) => {
    const [input, value] = line.trim().split(/\s+/, 2);
    const command = String(input || "").toLowerCase();
    const aliases = { temp: "temperature", temperature: "temperature", humidity: "humidity", lux: "lux", motion: "motion" };

    if (aliases[command]) {
      setSensorValue(aliases[command], value);
    } else if (command === "state") {
      console.log(`[DEMO] Sensor: ${JSON.stringify(sensorValues)} | Actuator: ${JSON.stringify(actuatorState)}`);
    } else if (command === "help") {
      showHelp();
    } else if (command === "exit") {
      shutdown();
    } else if (command) {
      console.log("[DEMO] Lệnh không hợp lệ. Gõ help để xem danh sách.");
    }
  });
  process.on("SIGINT", shutdown);
  showHelp();
}

if (require.main === module) {
  startSimulator();
}

module.exports = { applyCommand, actuatorState, sensorValues, sensorBounds, setSensorValue };
