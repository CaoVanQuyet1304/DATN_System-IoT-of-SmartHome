const crypto = require("crypto");
const { Op } = require("sequelize");
const { sequelize, Device } = require("../backend/models");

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

  const credentials = {};
  await sequelize.transaction(async (transaction) => {
    const devices = await Device.findAll({
      where: { deviceCode: { [Op.in]: deviceCodes } },
      transaction
    });
    const foundCodes = new Set(devices.map((device) => device.deviceCode));
    const missingCodes = deviceCodes.filter((code) => !foundCodes.has(code));

    if (missingCodes.length && !loadTestArg) {
      throw new Error(`Cần tạo thiết bị trước trong hệ thống: ${missingCodes.join(", ")}`);
    }

    for (const deviceCode of missingCodes) {
      devices.push(await Device.create({
        deviceCode,
        name: `Thiết bị kiểm thử ${deviceCode}`,
        deviceType: "sensor_node",
        isActive: true
      }, { transaction }));
    }

    for (const device of devices) {
      const token = crypto.randomBytes(32).toString("hex");
      await device.update({ authToken: token }, { transaction });
      credentials[device.deviceCode] = token;
    }
  });

  console.log("Đã cấp token mới. Mỗi lần chạy sẽ thay token cũ:");
  console.log(JSON.stringify(credentials, null, 2));
  console.log("Lưu token bí mật vào thiết bị hoặc SIMULATOR_DEVICE_TOKENS; không commit token vào Git.");
}

main()
  .catch((error) => {
    console.error(`[DEVICE TOKEN] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
