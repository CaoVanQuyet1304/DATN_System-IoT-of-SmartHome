const crypto = require("crypto");
const env = require("../config/env");

// Dẫn xuất token danh tính cố định cho một thiết bị từ khoá "nhà máy".
// Cùng một deviceCode luôn cho ra cùng một token 64 ký tự hex, nên token
// được nạp sẵn trong firmware và token lưu trong DB luôn khớp nhau —
// thiết bị chỉ cần cắm điện là chạy, không phải nạp token thủ công.
function deriveDeviceToken(deviceCode) {
  return crypto
    .createHmac("sha256", env.mqtt.enrollmentKey)
    .update(`device:${deviceCode}`)
    .digest("hex");
}

module.exports = { deriveDeviceToken };
