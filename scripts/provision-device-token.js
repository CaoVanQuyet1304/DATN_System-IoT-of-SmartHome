/**
 * "Dây chuyền nhà máy": nạp danh tính cố định cho thiết bị.
 *
 * Với mỗi mã thiết bị, script:
 *   1. Dẫn xuất token danh tính cố định từ khoá nhà máy (giống hệt firmware + server).
 *   2. Lưu token vào DB (tạo thiết bị nếu chưa có) để lần sau không cần thêm lại.
 *   3. Sinh file device_secrets.h cho các sketch .ino khai báo đúng mã thiết bị đó,
 *      nhờ vậy thiết bị chỉ cần cắm điện là chạy, không phải nhập token thủ công.
 *
 * Cách dùng:
 *   npm run device:token -- ENV-01 HVAC-01 MULTI-01
 *   npm run device:token -- --loadtest=50 --prefix=LOAD
 *
 * File device_secrets.h đã được .gitignore — không commit token vào Git.
 */

const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");
const { sequelize, Device } = require("../backend/models");
const { deriveDeviceToken } = require("../backend/utils/deviceEnrollment");

const REPO_ROOT = path.join(__dirname, "..");
const SKETCH_ROOTS = ["firmware", "wokwi"];

function extractDeviceCode(source) {
  const match = source.match(/DEVICE_CODE\s*=\s*"([^"]+)"/);
  return match ? match[1] : null;
}

// Quét các thư mục chứa .ino để biết mỗi mã thiết bị nằm ở đâu.
function findSketchDirs(deviceCodes) {
  const wanted = new Set(deviceCodes);
  const dirsByCode = new Map();

  for (const rootName of SKETCH_ROOTS) {
    const rootDir = path.join(REPO_ROOT, rootName);
    if (!fs.existsSync(rootDir)) {
      continue;
    }

    const stack = [rootDir];
    while (stack.length > 0) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== "build") {
            stack.push(full);
          }
        } else if (entry.name.endsWith(".ino")) {
          const code = extractDeviceCode(fs.readFileSync(full, "utf8"));
          if (code && wanted.has(code)) {
            if (!dirsByCode.has(code)) {
              dirsByCode.set(code, new Set());
            }
            dirsByCode.get(code).add(dir);
          }
        }
      }
    }
  }

  return dirsByCode;
}

function writeSecretsHeader(dir, deviceCode, token) {
  const content = [
    "// TỰ SINH bởi scripts/provision-device-token.js — KHÔNG commit file này.",
    "// Token danh tính nạp sẵn tại nhà máy cho thiết bị bên dưới.",
    "#pragma once",
    `#define DEVICE_CODE_VALUE "${deviceCode}"`,
    `#define DEVICE_AUTH_TOKEN "${token}"`,
    ""
  ].join("\n");

  fs.writeFileSync(path.join(dir, "device_secrets.h"), content, "utf8");
}

async function main() {
  const args = process.argv.slice(2);
  const loadTestArg = args.find((arg) => arg.startsWith("--loadtest="));
  const prefixArg = args.find((arg) => arg.startsWith("--prefix="));
  const loadTestCount = loadTestArg ? Number(loadTestArg.split("=")[1]) : null;
  const loadTestPrefix = prefixArg ? prefixArg.split("=")[1] : "LOAD";
  const deviceCodes = loadTestCount
    ? Array.from({ length: loadTestCount }, (_, index) => `${loadTestPrefix}-${String(index + 1).padStart(4, "0")}`)
    : [...new Set(args.map((code) => code.trim()).filter(Boolean))];

  if (loadTestArg && args.some((arg) => arg !== loadTestArg && arg !== prefixArg)) {
    throw new Error("Không kết hợp mã thiết bị cụ thể với chế độ --loadtest.");
  }
  if (loadTestArg && (!Number.isInteger(loadTestCount) || loadTestCount < 1 || loadTestCount > 2000)) {
    throw new Error("--loadtest phải nằm trong khoảng từ 1 đến 2000.");
  }
  if (loadTestArg && !/^[A-Za-z0-9_-]+$/.test(loadTestPrefix)) {
    throw new Error("--prefix chỉ được chứa chữ, số, dấu gạch ngang hoặc gạch dưới.");
  }
  if (deviceCodes.length === 0) {
    throw new Error(
      "Cách dùng: npm run device:token -- <DEVICE_CODE ...> hoặc npm run device:token -- --loadtest=50"
    );
  }

  await sequelize.authenticate();

  const tokens = {};
  await sequelize.transaction(async (transaction) => {
    const devices = await Device.findAll({
      where: { deviceCode: { [Op.in]: deviceCodes } },
      transaction
    });
    const foundCodes = new Set(devices.map((device) => device.deviceCode));

    for (const deviceCode of deviceCodes) {
      if (!foundCodes.has(deviceCode)) {
        devices.push(await Device.create({
          deviceCode,
          name: `Thiết bị ${deviceCode}`,
          deviceType: "sensor_node",
          isActive: true
        }, { transaction }));
      }
    }

    for (const device of devices) {
      const token = deriveDeviceToken(device.deviceCode);
      await device.update({ authToken: token }, { transaction });
      tokens[device.deviceCode] = token;
    }
  });

  const sketchDirs = findSketchDirs(deviceCodes);
  let headerCount = 0;
  for (const [deviceCode, dirs] of sketchDirs) {
    for (const dir of dirs) {
      writeSecretsHeader(dir, deviceCode, tokens[deviceCode]);
      headerCount += 1;
    }
  }

  console.log("Đã nạp danh tính cố định cho thiết bị (token dẫn xuất từ khoá nhà máy):");
  console.log(JSON.stringify(tokens, null, 2));
  console.log(`Đã sinh ${headerCount} file device_secrets.h cho các sketch tương ứng.`);
  console.log("Không commit token hoặc device_secrets.h vào Git.");
}

main()
  .catch((error) => {
    console.error(`[DEVICE TOKEN] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
