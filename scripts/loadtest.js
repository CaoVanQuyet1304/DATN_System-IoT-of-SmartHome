/**
 * Kiểm thử tải MQTT (load test) end-to-end.
 *
 * Giả lập nhiều thiết bị ảo cùng gửi status + telemetry qua MQTT để đo
 * khả năng chịu tải của luồng thu nhận dữ liệu (MQTT -> backend -> MySQL -> Socket.IO).
 *
 * Script đo cả hai phía:
 *   - Phía gửi: số telemetry/status đã publish, tốc độ gửi.
 *   - Phía nhận: số bản ghi thực sự được backend ghi vào bảng sensor_data,
 *     tốc độ ghi DB, tỉ lệ ghi thành công và thời gian xả hàng đợi (drain).
 *
 * Cách dùng (PowerShell/Bash):
 *   node scripts/loadtest.js
 *   node scripts/loadtest.js --devices=200 --interval=500 --duration=60
 *   node scripts/loadtest.js --devices=50 --interval=1000 --duration=30 --qos=1
 *
 * Tham số (cũng có thể đặt qua biến môi trường):
 *   --devices    Số thiết bị ảo                (mặc định LOAD_TEST_DEVICES=50)
 *   --interval   Khoảng gửi telemetry (ms)     (mặc định LOAD_TEST_INTERVAL=1000)
 *   --duration   Thời gian chạy (giây)         (mặc định LOAD_TEST_DURATION=30)
 *   --qos        0 hoặc 1                       (mặc định LOAD_TEST_QOS=0)
 *   --prefix     Tiền tố mã thiết bị           (mặc định LOAD_TEST_PREFIX=LOAD)
 *
 * Lưu ý: script cần backend đang chạy (đã kết nối broker + MySQL) và các thiết bị
 * LOAD-* đã được cấp token trùng với SIMULATOR_DEVICE_TOKENS trong .env.
 */

const mqtt = require("mqtt");
const { Op } = require("sequelize");
const env = require("../backend/config/env");
const { sequelize, Device, SensorData } = require("../backend/models");
const { assertDeviceTokens, getDeviceToken } = require("../backend/utils/simulatorAuth");

function readArgs() {
  const args = {};
  process.argv.slice(2).forEach((raw) => {
    const match = raw.match(/^--([^=]+)=?(.*)$/);
    if (match) {
      args[match[1]] = match[2];
    }
  });
  return args;
}

const args = readArgs();

const DEVICE_COUNT = Number(args.devices || process.env.LOAD_TEST_DEVICES || 50);
const INTERVAL_MS = Number(args.interval || process.env.LOAD_TEST_INTERVAL || 1000);
const DURATION_SEC = Number(args.duration || process.env.LOAD_TEST_DURATION || 30);
const QOS = Number(args.qos ?? process.env.LOAD_TEST_QOS ?? 0);
const PREFIX = args.prefix || process.env.LOAD_TEST_PREFIX || "LOAD";

const topicRoot = env.mqtt.topicRoot;

// Các khóa không phải dữ liệu cảm biến (không sinh bản ghi sensor_data)
const META_KEYS = new Set(["deviceCode", "token", "timestamp", "deviceType", "authToken", "deviceToken"]);

function deviceCode(index) {
  return `${PREFIX}-${String(index).padStart(4, "0")}`;
}

function buildTelemetry(code) {
  return {
    deviceCode: code,
    token: getDeviceToken(code),
    timestamp: new Date().toISOString(),
    temperature: Number((20 + Math.random() * 15).toFixed(2)),
    humidity: Number((40 + Math.random() * 40).toFixed(2)),
    lux: Number((Math.random() * 1000).toFixed(0))
  };
}

function sensorKeyCount() {
  return Object.keys(buildTelemetry(deviceCode(1))).filter((key) => !META_KEYS.has(key)).length;
}

function publishJson(client, topic, payload) {
  return new Promise((resolve) => {
    client.publish(topic, JSON.stringify(payload), { qos: QOS }, () => resolve());
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function countPersisted(deviceIds) {
  return SensorData.count({ where: { deviceId: { [Op.in]: deviceIds } } });
}

// Chờ backend ghi hết dữ liệu còn tồn (hàng đợi) rồi trả về tổng bản ghi cuối cùng.
async function waitForDrain(deviceIds, { intervalMs = 1000, stableRounds = 3, maxMs = 60000, startRef = Date.now() } = {}) {
  const startedAt = Date.now();
  let last = await countPersisted(deviceIds);
  let lastChangedAt = startRef;
  let stable = 0;

  while (Date.now() - startedAt < maxMs) {
    await sleep(intervalMs);
    const current = await countPersisted(deviceIds);
    if (current === last) {
      stable += 1;
      if (stable >= stableRounds) {
        break;
      }
    } else {
      stable = 0;
      last = current;
      lastChangedAt = Date.now();
    }
  }

  return { finalCount: last, drainMs: Date.now() - startedAt, lastChangedAt };
}

async function main() {
  const deviceCodes = Array.from({ length: DEVICE_COUNT }, (_, index) => deviceCode(index + 1));
  if (!assertDeviceTokens(deviceCodes)) {
    throw new Error("Hãy cấp token cho các thiết bị load test trước khi chạy.");
  }

  await sequelize.authenticate();

  const devices = await Device.findAll({
    where: { deviceCode: { [Op.in]: deviceCodes } },
    attributes: ["id", "deviceCode"]
  });
  const idByCode = new Map(devices.map((device) => [device.deviceCode, device.id]));
  const missingCodes = deviceCodes.filter((code) => !idByCode.has(code));
  if (missingCodes.length) {
    throw new Error(`Thiết bị chưa có trong DB: ${missingCodes.join(", ")}`);
  }
  const deviceIds = deviceCodes.map((code) => idByCode.get(code));
  const rowsPerMessage = sensorKeyCount();

  console.log("[LoadTest] Cấu hình:", {
    broker: env.mqtt.brokerUrl,
    topicRoot,
    devices: DEVICE_COUNT,
    intervalMs: INTERVAL_MS,
    durationSec: DURATION_SEC,
    qos: QOS,
    rowsPerTelemetry: rowsPerMessage
  });

  const baselineCount = await countPersisted(deviceIds);
  console.log(`[LoadTest] Bản ghi sensor_data hiện có (nhóm kiểm thử): ${baselineCount}`);

  const client = mqtt.connect(env.mqtt.brokerUrl, {
    clientId: `${env.mqtt.clientId}-loadtest-${Date.now()}`,
    username: env.mqtt.username || undefined,
    password: env.mqtt.password || undefined,
    reconnectPeriod: 3000,
    clean: true
  });

  await new Promise((resolve, reject) => {
    client.once("connect", resolve);
    client.once("error", reject);
  });
  console.log("[LoadTest] Đã kết nối broker. Bắt đầu gửi dữ liệu...");

  // Gửi status online cho tất cả thiết bị một lần (song song, không chặn nhịp gửi).
  await Promise.all(
    deviceCodes.map((code) =>
      publishJson(client, `${topicRoot}/devices/${code}/status`, {
        deviceCode: code,
        status: "online",
        deviceType: "sensor_node",
        token: getDeviceToken(code)
      })
    )
  );
  const statusCount = DEVICE_COUNT;
  console.log(`[LoadTest] Đã gửi status cho ${statusCount} thiết bị ảo.`);

  // Vòng gửi telemetry: mỗi thiết bị gửi 1 bản tin mỗi INTERVAL_MS.
  // Dùng vòng lặp tự lên lịch (thay setInterval) để các tick không chồng lấn khi
  // độ trễ broker cao, nhờ đó số liệu đo được phản ánh đúng tải thực tế.
  let telemetryCount = 0;
  const startedAt = Date.now();
  const endAt = startedAt + DURATION_SEC * 1000;
  let tick = 0;

  while (Date.now() < endAt) {
    const target = startedAt + tick * INTERVAL_MS;
    const wait = target - Date.now();
    if (wait > 0) {
      await sleep(wait);
    }
    if (Date.now() >= endAt) {
      break;
    }

    await Promise.all(
      deviceCodes.map((code) =>
        publishJson(client, `${topicRoot}/devices/${code}/telemetry`, buildTelemetry(code)).then(() => {
          telemetryCount += 1;
        })
      )
    );
    tick += 1;
  }

  const elapsedSec = (Date.now() - startedAt) / 1000;
  const sendRate = telemetryCount / elapsedSec;
  const expectedRows = telemetryCount * rowsPerMessage;

  console.log("[LoadTest] Đã gửi xong. Chờ backend ghi hết dữ liệu vào MySQL...");
  const { finalCount, drainMs, lastChangedAt } = await waitForDrain(deviceIds);

  const persisted = finalCount - baselineCount;
  const successRate = expectedRows > 0 ? (persisted / expectedRows) * 100 : 0;
  // Thời gian xử lý thực = từ lúc bắt đầu gửi đến khi backend ghi xong bản ghi cuối.
  const processingSec = Math.max(0.001, (lastChangedAt - startedAt) / 1000);
  const writeRate = persisted / processingSec;
  const sustainedMsgRate = telemetryCount / processingSec;

  console.log("\n[LoadTest] ===== KẾT QUẢ =====");
  console.log(`Thiết bị ảo            : ${DEVICE_COUNT}`);
  console.log(`Khoảng gửi (ms)        : ${INTERVAL_MS}`);
  console.log(`QoS                    : ${QOS}`);
  console.log(`Thời gian gửi          : ${elapsedSec.toFixed(1)}s`);
  console.log(`Telemetry đã gửi       : ${telemetryCount}`);
  console.log(`Status đã gửi          : ${statusCount}`);
  console.log(`Tốc độ gửi             : ${sendRate.toFixed(1)} msg/s`);
  console.log(`Bản ghi DB kỳ vọng     : ${expectedRows}`);
  console.log(`Bản ghi DB thực tế     : ${persisted}`);
  console.log(`Tỉ lệ ghi thành công   : ${successRate.toFixed(2)}%`);
  console.log(`Thời gian xả hàng đợi  : ${(drainMs / 1000).toFixed(1)}s`);
  console.log(`Thời gian xử lý (gửi+xả): ${processingSec.toFixed(1)}s`);
  console.log(`Tốc độ xử lý ổn định   : ${writeRate.toFixed(1)} rows/s (${sustainedMsgRate.toFixed(1)} msg/s)`);

  client.end(true);
  await sequelize.close();
  process.exit(0);
}

main().catch(async (error) => {
  console.error("[LoadTest] Lỗi:", error.message);
  try {
    await sequelize.close();
  } catch (ignored) {
    // bỏ qua lỗi đóng kết nối
  }
  process.exit(1);
});
