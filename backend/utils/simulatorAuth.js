let deviceTokens = {};

try {
  deviceTokens = JSON.parse(process.env.SIMULATOR_DEVICE_TOKENS || "{}");
} catch (error) {
  throw new Error("SIMULATOR_DEVICE_TOKENS phải là một JSON object hợp lệ.");
}

function getDeviceToken(deviceCode) {
  const token = deviceTokens[deviceCode];
  return typeof token === "string" ? token : "";
}

function assertDeviceTokens(deviceCodes) {
  const invalidCodes = deviceCodes.filter((deviceCode) => !/^[a-f\d]{64}$/i.test(getDeviceToken(deviceCode)));
  if (invalidCodes.length) {
    console.error(
      `[SIM] Thiếu token 256-bit hợp lệ cho: ${invalidCodes.join(", ")}. ` +
      "Cấp token trước bằng npm run device:token -- <DEVICE_CODE ...>, " +
      "sau đó cấu hình SIMULATOR_DEVICE_TOKENS trong .env."
    );
    return false;
  }
  return true;
}

module.exports = { assertDeviceTokens, getDeviceToken };
