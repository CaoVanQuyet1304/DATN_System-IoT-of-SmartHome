const { deriveDeviceToken } = require("./deviceEnrollment");

let overrides = {};

try {
  overrides = JSON.parse(process.env.SIMULATOR_DEVICE_TOKENS || "{}");
} catch (error) {
  throw new Error("SIMULATOR_DEVICE_TOKENS phải là một JSON object hợp lệ.");
}

// Token danh tính của thiết bị giả lập.
// Mặc định dẫn xuất từ khoá "nhà máy" nên luôn trùng với token mà backend
// lưu trong DB và token nạp sẵn trong firmware — không cần cấu hình thủ công.
// Có thể ghi đè từng thiết bị qua SIMULATOR_DEVICE_TOKENS khi cần.
function getDeviceToken(deviceCode) {
  const override = overrides[deviceCode];
  if (typeof override === "string" && override.length > 0) {
    return override;
  }
  return deriveDeviceToken(deviceCode);
}

module.exports = { getDeviceToken };
