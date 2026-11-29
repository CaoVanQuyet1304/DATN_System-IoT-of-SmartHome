/**
 * Kiểm thử tải MQTT (load test).
 *
 * Giả lập nhiều thiết bị ảo cùng gửi status + telemetry qua MQTT để đo
 * khả năng chịu tải của luồng thu nhận dữ liệu (MQTT -> backend -> MySQL -> Socket.IO).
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
 *   --qos        0 hoặc 1                       (mặc định LOAD_TEST_QOS=1)
 *   --prefix     Tiền tố mã thiết bị           (mặc định LOAD_TEST_PREFIX=LOAD)
 *
 * Lưu ý: script chỉ bắn dữ liệu, không tự đọc DB. Muốn đo end-to-end, xem
 * số bản ghi trong bảng sensor_data trước/sau khi chạy.
 */

const mqtt = require("mqtt");
const env = require("../backend/config/env");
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
const QOS = Number(args.qos ?? process.env.LOAD_TEST_QOS ?? 1);
const PREFIX = args.prefix || process.env.LOAD_TEST_PREFIX || "LOAD";

const topicRoot = env.mqtt.topicRoot;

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

function publishJson(client, topic, payload) {
  return new Promise((resolve) => {
    client.publish(topic, JSON.stringify(payload), { qos: QOS }, () => resolve());
  });
}

async function main() {
  const deviceCodes = Array.from({ length: DEVICE_COUNT }, (_, index) => deviceCode(index + 1));
  if (!assertDeviceTokens(deviceCodes)) {
    throw new Error("Hãy cấp token cho các thiết bị load test trước khi chạy.");
  }

  console.log("[LoadTest] Cấu hình:", {
    broker: env.mqtt.brokerUrl,
    topicRoot,
    devices: DEVICE_COUNT,
    intervalMs: INTERVAL_MS,
    durationSec: DURATION_SEC,
    qos: QOS
  });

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

  let telemetryCount = 0;
  let statusCount = 0;
  const startedAt = Date.now();

  // Gửi status online cho tất cả thiết bị một lần
  for (let i = 1; i <= DEVICE_COUNT; i += 1) {
    const code = deviceCode(i);
    await publishJson(client, `${topicRoot}/devices/${code}/status`, {
      deviceCode: code,
      status: "online",
      deviceType: "sensor_node",
      token: getDeviceToken(code)
    });
    statusCount += 1;
  }
  console.log(`[LoadTest] Đã gửi status cho ${statusCount} thiết bị ảo.`);

  const timer = setInterval(async () => {
    for (let i = 1; i <= DEVICE_COUNT; i += 1) {
      const code = deviceCode(i);
      await publishJson(client, `${topicRoot}/devices/${code}/telemetry`, buildTelemetry(code));
      telemetryCount += 1;
    }
  }, INTERVAL_MS);

  // Dừng sau DURATION_SEC
  setTimeout(() => {
    clearInterval(timer);

    const elapsedSec = (Date.now() - startedAt) / 1000;
    const rate = telemetryCount / elapsedSec;
    const expectedPerTick = DEVICE_COUNT / (INTERVAL_MS / 1000);

    console.log("\n[LoadTest] ===== KẾT QUẢ =====");
    console.log(`Thiết bị ảo        : ${DEVICE_COUNT}`);
    console.log(`Telemetry đã gửi   : ${telemetryCount}`);
    console.log(`Status đã gửi      : ${statusCount}`);
    console.log(`Thời gian chạy     : ${elapsedSec.toFixed(1)}s`);
    console.log(`Tốc độ gửi         : ${rate.toFixed(1)} msg/s`);
    console.log(`Tốc độ lý thuyết   : ${expectedPerTick.toFixed(1)} msg/s`);
    console.log("[LoadTest] Kiểm tra bảng sensor_data và trạng thái thiết bị để đối chiếu.");

    client.end(true, () => process.exit(0));
  }, DURATION_SEC * 1000);
}

main().catch((error) => {
  console.error("[LoadTest] Lỗi:", error.message);
  process.exit(1);
});
