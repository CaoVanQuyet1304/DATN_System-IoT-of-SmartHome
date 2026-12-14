const crypto = require("crypto");
const fs = require("fs");
const mqtt = require("mqtt");
const Joi = require("joi");
const env = require("../config/env");
const { Op } = require("sequelize");
const { Device, DeviceCommand, SensorData, RevokedDevice } = require("../models");
const { emitEvent } = require("./socketService");
const { checkRules } = require("./automationService");
const { maybeCreateAlert } = require("./alertService");
const { getEffectiveSettings } = require("./settingsService");
const { mergeDeviceComponents } = require("../utils/deviceComponents");
const { deriveDeviceToken } = require("../utils/deviceEnrollment");

let mqttClient;
let timeoutSweepStarted = false;

const DEADLOCK_ERRNO = 1213;
const DEADLOCK_MAX_RETRIES = 3;
const DEADLOCK_RETRY_DELAY_MS = 50;

// Hàng đợi xử lý tuần tự theo từng thiết bị. Các bản tin MQTT của cùng một deviceCode
// phải chạy lần lượt vì nếu chồng lấn sẽ chèn sensor_data đồng thời cho cùng device_id,
// gây deadlock: khóa ngoại lấy S-lock trên row devices còn trigger
// trg_update_device_on_sensor_data lại đòi X-lock trên chính row đó.
const deviceMessageChains = new Map();

function getDeviceCodeFromTopic(topic) {
  const topicParts = String(topic).split("/");
  return topicParts[topicParts.length - 2] || null;
}

function enqueueDeviceMessage(deviceCode, task) {
  const previous = deviceMessageChains.get(deviceCode) || Promise.resolve();
  // Dù bản tin trước thành công hay lỗi, bản tin sau vẫn phải được chạy tiếp.
  const current = previous.then(task, task);
  deviceMessageChains.set(deviceCode, current);

  const cleanup = () => {
    if (deviceMessageChains.get(deviceCode) === current) {
      deviceMessageChains.delete(deviceCode);
    }
  };
  current.then(cleanup, cleanup);

  return current;
}

function isDeadlockError(error) {
  if (!error) {
    return false;
  }
  const errno = error.parent?.errno ?? error.original?.errno;
  if (errno === DEADLOCK_ERRNO) {
    return true;
  }
  const code = error.parent?.code ?? error.original?.code;
  if (code === "ER_LOCK_DEADLOCK") {
    return true;
  }
  return /deadlock found|er_lock_deadlock/i.test(error.message || "");
}

// MySQL khuyến nghị thử lại khi gặp deadlock (lỗi 1213) thay vì bỏ luôn bản tin.
async function withDeadlockRetry(operation, label = "thao tác") {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isDeadlockError(error) || attempt >= DEADLOCK_MAX_RETRIES) {
        throw error;
      }
      const delay = DEADLOCK_RETRY_DELAY_MS * (attempt + 1);
      console.warn(`[MQTT] Deadlock khi ${label}, thử lại lần ${attempt + 1}/${DEADLOCK_MAX_RETRIES} sau ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

const telemetrySchema = Joi.object({
  deviceCode: Joi.string().required(),
  timestamp: Joi.alternatives().try(
    Joi.date().iso(),
    Joi.number()
  ).required(),
  deviceType: Joi.string().valid("sensor_node", "actuator", "hybrid").optional()
}).unknown(true);

function getTopic(topicSuffix) {
  return `${env.mqtt.topicRoot}/${topicSuffix}`;
}

function parseJsonPayload(message) {
  try {
    return JSON.parse(message.toString());
  } catch (error) {
    return null;
  }
}

/**
 * Xác thực thiết bị gửi dữ liệu/lệnh qua MQTT để chống giả mạo.
 * - Thiết bị phải được đăng ký và có authToken.
 * - Payload phải gửi kèm token khớp.
 *   Hỗ trợ các khóa: token | authToken | deviceToken.
 */
function verifyDeviceToken(device, payload) {
  const expected = device && device.authToken;
  if (typeof expected !== "string" || !/^[a-f\d]{64}$/i.test(expected)) {
    return false;
  }

  const provided = payload && (payload.token || payload.authToken || payload.deviceToken);
  if (typeof provided !== "string" || !/^[a-f\d]{64}$/i.test(provided)) {
    return false;
  }

  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}

function emitRealtimeEvent(primaryEvent, legacyEvent, payload) {
  // Chỉ emit tên chuẩn mới – không emit legacy để tránh frontend gọi handler 2 lần
  emitEvent(primaryEvent, payload);
}

function getProvidedToken(payload) {
  return payload && (payload.token || payload.authToken || payload.deviceToken);
}

/**
 * Token danh tính do "nhà máy" dẫn xuất cho deviceCode (ghi sẵn trong firmware).
 * Dùng để xác minh thiết bị chính hãng ngay cả khi chưa có trong DB.
 */
function isFactoryToken(deviceCode, payload) {
  const provided = getProvidedToken(payload);
  if (typeof provided !== "string" || !/^[a-f\d]{64}$/i.test(provided)) {
    return false;
  }
  const expected = deriveDeviceToken(deviceCode);
  return crypto.timingSafeEqual(Buffer.from(provided.toLowerCase()), Buffer.from(expected));
}

async function findAuthenticatedDevice(deviceCode, payload, channel) {
  const device = await Device.findOne({ where: { deviceCode } });

  if (!device) {
    // Zero-touch enrollment: thiết bị chính hãng (token khớp khoá nhà máy) tự được
    // thêm vào hệ thống trong lần kết nối đầu tiên, lưu token vào DB để dùng lại.
    if (!isFactoryToken(deviceCode, payload)) {
      console.warn(`[MQTT] Từ chối ${channel}: thiết bị ${deviceCode} chưa được đăng ký`);
      return null;
    }

    // Thiết bị từng bị người dùng xóa khỏi hệ thống thì không tự thêm lại.
    const revoked = await RevokedDevice.findOne({ where: { deviceCode } });
    if (revoked) {
      console.warn(`[MQTT] Từ chối ${channel}: thiết bị ${deviceCode} đã bị xóa khỏi hệ thống, không tự thêm lại`);
      return null;
    }

    const created = await Device.create({
      deviceCode,
      name: `Thiết bị ${deviceCode}`,
      authToken: deriveDeviceToken(deviceCode)
    });
    console.log(`[MQTT] Tự động thêm thiết bị ${deviceCode} vào hệ thống`);
    return created;
  }

  // Chấp nhận token lưu trong DB (đã cấp/thêm trước đó) hoặc token nhà máy.
  if (!verifyDeviceToken(device, payload) && !isFactoryToken(deviceCode, payload)) {
    console.warn(`[MQTT] Từ chối ${channel}: token không hợp lệ cho thiết bị ${deviceCode}`);
    return null;
  }

  return device;
}

async function resolveDevice(deviceOrCode) {
  if (!deviceOrCode) {
    return null;
  }

  if (typeof deviceOrCode === "string") {
    return Device.findOne({ where: { deviceCode: deviceOrCode } });
  }

  return deviceOrCode;
}

function serializeDevice(device) {
  return {
    id: device.id,
    deviceCode: device.deviceCode,
    name: device.name,
    location: device.location,
    isOnline: device.isOnline,
    lastStatus: device.lastStatus,
    lastSeenAt: device.lastSeenAt,
    deviceType: device.deviceType,
    description: device.description,
    imageUrl: device.imageUrl,
    components: device.components
  };
}

function serializeCommand(command) {
  if (!command) {
    return null;
  }

  const raw = typeof command.toJSON === "function" ? command.toJSON() : command;
  return {
    id: raw.id,
    commandId: raw.commandId,
    deviceId: raw.deviceId,
    action: raw.action,
    payload: raw.payload,
    status: raw.status,
    ackTopic: raw.ackTopic,
    responsePayload: raw.responsePayload,
    errorMessage: raw.errorMessage,
    sentAt: raw.sentAt,
    ackedAt: raw.ackedAt,
    failedAt: raw.failedAt,
    expiresAt: raw.expiresAt,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deviceCode: raw.device?.deviceCode,
    deviceName: raw.device?.name
  };
}

function emitCommandUpdate(command) {
  emitRealtimeEvent("device-command:update", null, serializeCommand(command));
}

async function handleStatusMessage(deviceCode, payload, isRetained = false) {
  if (payload.status === "online" && isRetained) {
    console.log(`[MQTT] Bỏ qua trạng thái online retained cũ của thiết bị: ${deviceCode}`);
    return;
  }

  const device = await findAuthenticatedDevice(deviceCode, payload, "status");
  if (!device) {
    return;
  }

  // Nếu thiết bị bị dừng kết nối (isActive = false), bỏ qua cập nhật từ simulator
  if (!device.isActive) {
    console.log(`[MQTT] Bỏ qua status message cho thiết bị không hoạt động: ${deviceCode}`);
    return;
  }
  
  const status = payload.status === "online" ? "online" : "offline";

  const updateData = {
    isOnline: status === "online",
    lastStatus: status,
    lastSeenAt: new Date()
  };

  if (payload && payload.components !== undefined && payload.components !== null) {
    updateData.components = mergeDeviceComponents(device.components, payload.components);
  }

  await device.update(updateData);

  // Chỉ emit canonical event name 'device:status' – frontend không lắng nghe legacy 'deviceStatus' nữa
  emitEvent("device:status", serializeDevice(device));
}

async function handleTelemetryMessage(deviceCode, payload) {
  // Validate telemetry payload
  const { error, value: validatedPayload } = telemetrySchema.validate(payload);
  
  if (error) {
    console.error(`[MQTT] Xác thực dữ liệu thất bại cho ${deviceCode}:`, error.message);
    return;
  }

  if (validatedPayload.deviceCode !== deviceCode) {
    console.warn(`[MQTT] Từ chối telemetry: deviceCode không khớp topic ${deviceCode}`);
    return;
  }

  const device = await findAuthenticatedDevice(deviceCode, validatedPayload, "telemetry");
  if (!device) {
    return;
  }

  // Bỏ qua telemetry của thiết bị đã bị vô hiệu hóa hoặc ngắt kết nối thủ công.
  if (!device.isActive) {
    console.log(`[MQTT] Bỏ qua telemetry message cho thiết bị không hoạt động: ${deviceCode}`);
    return;
  }
  
  const receivedAt = new Date();
  const sensorMetaMap = (device.components && typeof device.components === "object" && !Array.isArray(device.components))
    ? device.components.sensors || {}
    : {};

  // Bảng chuẩn hoá tên cảm biến: key thô từ telemetry → dataType chuẩn dùng trong DB/frontend
  const SENSOR_KEY_MAP = {
    lux: "light",          // cảm biến ánh sáng BH1750 / LDR gửi "lux", frontend dùng "light"
    co: "co",              // giữ nguyên
    soil_moisture: "soil_moisture",
    uv_index: "uv_index",
    water_level: "water_level"
  };

  const EXCLUDED_KEYS = new Set([
    "deviceCode",
    "timestamp",
    "deviceType",
    "_state",
    "token",
    "authToken",
    "deviceToken"
  ]);
  const sensorKeys = Object.keys(validatedPayload).filter(
    (key) => !EXCLUDED_KEYS.has(key) && typeof validatedPayload[key] !== "object"
  );

  const sensorRecords = [];
  for (const key of sensorKeys) {
    const normalizedKey = SENSOR_KEY_MAP[key] || key;
    // Bọc retry khi deadlock: nếu câu INSERT bị rollback, thử lại không tạo bản ghi trùng.
    const record = await withDeadlockRetry(
      () => SensorData.create({
        deviceId: device.id,
        dataType: normalizedKey,
        dataValue: validatedPayload[key],
        unit: sensorMetaMap?.[key]?.unit ?? null,
        receivedAt
      }),
      `ghi dữ liệu cảm biến ${normalizedKey}`
    );
    sensorRecords.push(record);

    await checkRules(device.id, normalizedKey, validatedPayload[key]);
  }

  // Check and create alert if needed
  await maybeCreateAlert(device, validatedPayload, receivedAt);

  await device.update({
    isOnline: true,
    lastStatus: "online",
    lastSeenAt: receivedAt
  });

  const serializedDevice = serializeDevice(device);

  emitEvent("device:status", serializedDevice);
  emitEvent("telemetry:update", {
    sensors: sensorRecords,
    device: serializedDevice
  });
}

async function handleAckMessage(deviceCode, payload) {
  const device = await findAuthenticatedDevice(deviceCode, payload, "ACK");
  if (!device) {
    return;
  }

  const commandId = String(payload.command_id || payload.commandId || "").trim();
  if (!commandId) {
    return;
  }

  const command = await DeviceCommand.findOne({
    where: { commandId },
    include: [{ model: Device, as: "device" }]
  });

  if (!command) {
    return;
  }

  if (!command.device || command.device.id !== device.id) {
    console.warn(`[MQTT] Từ chối ACK: lệnh ${commandId} không thuộc thiết bị ${deviceCode}`);
    return;
  }

  const ackStatus = payload.status === "failed" ? "failed" : "acked";
  const now = new Date();

  await command.update({
    status: ackStatus,
    responsePayload: payload,
    errorMessage: payload.error || null,
    ackedAt: ackStatus === "acked" ? now : command.ackedAt,
    failedAt: ackStatus === "failed" ? now : command.failedAt
  });

  emitCommandUpdate(command);
  console.log(`[MQTT] ACK ${ackStatus} cho ${deviceCode}: ${commandId}`);
}

async function routeIncomingMessage(topic, message, packet = {}) {
  const payload = parseJsonPayload(message);

  if (!payload) {
    return;
  }

  const topicParts = topic.split("/");
  const channel = topicParts[topicParts.length - 1];
  const deviceCode = topicParts[topicParts.length - 2];

  if (!deviceCode) {
    return;
  }

  if (channel === "status") {
    await handleStatusMessage(deviceCode, payload, packet.retain === true);
  }

  if (channel === "telemetry") {
    await handleTelemetryMessage(deviceCode, payload);
  }

  if (channel === "acks") {
    await handleAckMessage(deviceCode, payload);
  }
}

async function markTimedOutCommands() {
  const now = new Date();
  const commands = await DeviceCommand.findAll({
    where: {
      status: {
        [Op.in]: ["pending", "sent"]
      },
      expiresAt: {
        [Op.lte]: now
      }
    },
    include: [{ model: Device, as: "device" }]
  });

  for (const command of commands) {
    await command.update({
      status: "timeout",
      failedAt: now,
      errorMessage: command.errorMessage || "Thiết bị không phản hồi ACK đúng hạn"
    });
    emitCommandUpdate(command);
  }
}

async function markStaleDevicesOffline() {
  const staleBefore = new Date(Date.now() - env.device.heartbeatIntervalSeconds * 1000);
  const devices = await Device.findAll({
    where: {
      isOnline: true,
      [Op.or]: [
        { lastSeenAt: null },
        { lastSeenAt: { [Op.lte]: staleBefore } }
      ]
    }
  });

  for (const device of devices) {
    await device.update({
      isOnline: false,
      lastStatus: "offline"
    });
    emitEvent("device:status", serializeDevice(device));
  }
}

function startTimeoutSweep() {
  if (timeoutSweepStarted) {
    return;
  }

  timeoutSweepStarted = true;
  setInterval(() => {
    markTimedOutCommands().catch((error) => {
      console.error("[MQTT] Lỗi kiểm tra timeout lệnh:", error.message);
    });
    markStaleDevicesOffline().catch((error) => {
      console.error("[MQTT] Lỗi kiểm tra trạng thái thiết bị:", error.message);
    });
  }, 10_000);
}

function publishAsync(topic, payload) {
  return new Promise((resolve, reject) => {
    mqttClient.publish(topic, JSON.stringify(payload), { qos: Number(env.mqtt.qos) || 0 }, (error) => {
      if (error) {
        return reject(error);
      }

      return resolve();
    });
  });
}

async function initializeMqtt() {
  const connectOptions = {
    clientId: env.mqtt.clientId,
    username: env.mqtt.username || undefined,
    password: env.mqtt.password || undefined,
    reconnectPeriod: 5000,
    clean: true
  };

  // Hỗ trợ TLS (mqtts://). Nếu broker dùng chứng chỉ tự ký, trỏ MQTT_CA_PATH.
  if (env.mqtt.caPath) {
    try {
      connectOptions.ca = fs.readFileSync(env.mqtt.caPath);
    } catch (error) {
      console.error("[MQTT] Không đọc được CA tại MQTT_CA_PATH:", error.message);
    }
  }
  if (env.mqtt.rejectUnauthorized === false) {
    connectOptions.rejectUnauthorized = false;
  }

  mqttClient = mqtt.connect(env.mqtt.brokerUrl, connectOptions);

  mqttClient.on("connect", () => {
    console.log("[MQTT] Đã kết nối đến broker");
    const subscribeOptions = { qos: Number(env.mqtt.qos) || 0 };
    mqttClient.subscribe(getTopic("devices/+/status"), subscribeOptions);
    mqttClient.subscribe(getTopic("devices/+/telemetry"), subscribeOptions);
    mqttClient.subscribe(getTopic("devices/+/acks"), subscribeOptions);
  });

  mqttClient.on("message", (topic, message, packet) => {
    const deviceCode = getDeviceCodeFromTopic(topic);
    const task = () => routeIncomingMessage(topic, message, packet);
    // Xử lý tuần tự theo thiết bị để các bản tin cùng deviceCode không chạy chồng lấn.
    const run = deviceCode ? enqueueDeviceMessage(deviceCode, task) : task();

    run.catch((error) => {
      console.error("[MQTT] Lỗi xử lý tin nhắn:", error.message);
    });
  });

  mqttClient.on("error", (error) => {
    console.error("[MQTT] Lỗi kết nối:", error.message);
  });

  await markStaleDevicesOffline();
  startTimeoutSweep();
}

async function publishDeviceCommand(deviceOrCode, payload) {
  if (!mqttClient || !mqttClient.connected) {
    throw new Error("MQTT client chưa kết nối");
  }

  const device = await resolveDevice(deviceOrCode);
  if (!device) {
    throw new Error("Không tìm thấy thiết bị để gửi lệnh");
  }
  if (!device.authToken) {
    throw new Error("Thiết bị chưa được cấp token xác thực MQTT");
  }

  const settings = await getEffectiveSettings(device.id);
  const commandId = crypto.randomUUID();
  const ackTopic = getTopic(`devices/${device.deviceCode}/acks`);
  const timeoutSeconds = settings.effective.commandTimeoutSeconds || 15;
  const expiresAt = new Date(Date.now() + timeoutSeconds * 1000);
  const mqttPayload = {
    commandId,
    command_id: commandId,
    action: payload.action,
    payload: payload.payload || {},
    timestamp: payload.timestamp || new Date().toISOString(),
    ackTopic
  };

  const command = await DeviceCommand.create({
    commandId,
    deviceId: device.id,
    action: mqttPayload.action,
    payload: mqttPayload.payload,
    status: "pending",
    ackTopic,
    expiresAt
  });

  await command.reload({ include: [{ model: Device, as: "device" }] });
  emitCommandUpdate(command);

  const topic = getTopic(`devices/${device.deviceCode}/commands`);
  try {
    await publishAsync(topic, mqttPayload);
    await command.update({
      status: "sent",
      sentAt: new Date()
    });
    emitCommandUpdate(command);
    console.log(`[MQTT] Đã gửi lệnh đến ${device.deviceCode}:`, mqttPayload.action);
    return serializeCommand(command);
  } catch (error) {
    await command.update({
      status: "failed",
      failedAt: new Date(),
      errorMessage: error.message
    });
    emitCommandUpdate(command);
    throw error;
  }
}

function isMqttConnected() {
  return Boolean(mqttClient && mqttClient.connected);
}

module.exports = {
  initializeMqtt,
  isMqttConnected,
  publishDeviceCommand,
  routeIncomingMessage,
  markStaleDevicesOffline,
  markTimedOutCommands,
  verifyDeviceToken
};
