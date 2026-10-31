const SENSOR_LABELS = {
  temperature: "Nhiệt độ",
  humidity: "Độ ẩm",
  pressure: "Áp suất",
  smoke: "Khói",
  gas: "Khí gas",
  co: "Khí CO",
  light: "Ánh sáng",
  soil_moisture: "Độ ẩm đất",
  uv_index: "Chỉ số UV",
  water_level: "Mực nước"
};

const SENSOR_UNITS = {
  temperature: "°C",
  humidity: "%",
  pressure: "hPa",
  smoke: "ppm",
  gas: "ppm",
  co: "ppm",
  light: "lux",
  soil_moisture: "%",
  uv_index: "",
  water_level: "cm"
};

const SEVERITY_LABELS = {
  info: "Thông tin",
  warning: "Cảnh báo",
  critical: "Nghiêm trọng"
};

const OPERATOR_LABELS = {
  ">": "lớn hơn",
  "<": "nhỏ hơn",
  "==": "bằng",
  ">=": "lớn hơn hoặc bằng",
  "<=": "nhỏ hơn hoặc bằng",
  "!=": "khác"
};

function getSensorLabel(sensorType) {
  return SENSOR_LABELS[sensorType] || sensorType || "Cảm biến";
}

function getSensorUnit(sensorType, device) {
  const sensors = device?.components?.sensors;
  const sensorConfig = Array.isArray(sensors)
    ? sensors.find(sensor =>
      sensor.dataType === sensorType ||
      sensor.type === sensorType ||
      sensor.name === sensorType
    )
    : sensors?.[sensorType];
  if (typeof sensorConfig?.unit === "string" && sensorConfig.unit.trim()) {
    return sensorConfig.unit.trim();
  }
  return SENSOR_UNITS[sensorType] || "";
}

function formatValue(value, unit) {
  const numericValue = Number(value);
  const formattedValue = Number.isFinite(numericValue)
    ? numericValue.toLocaleString("vi-VN", { maximumFractionDigits: 2 })
    : String(value ?? "Chưa có dữ liệu");
  return unit ? `${formattedValue} ${unit}` : formattedValue;
}

function formatAlertDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || "Chưa ghi nhận");
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function formatAlertSubject(payload) {
  const severity = SEVERITY_LABELS[payload.severity] || payload.severity || "Cảnh báo";
  const sensor = getSensorLabel(payload.sensorType || payload.alertType);
  const deviceName = payload.deviceName || "Thiết bị";
  const heading = payload.isTest ? "Kiểm tra thông báo" : "Cảnh báo";
  return `${heading} - ${severity} - ${deviceName} - ${sensor}`;
}

function formatAlertNotification(payload) {
  const sensorType = payload.sensorType || payload.alertType;
  const sensorLabel = getSensorLabel(sensorType);
  const unit = getSensorUnit(sensorType, payload.device);
  const severity = SEVERITY_LABELS[payload.severity] || payload.severity || "Chưa xác định";
  const operator = OPERATOR_LABELS[payload.operator] || payload.operator || "không xác định";
  const deviceName = payload.deviceName || "Chưa xác định";
  const location = payload.location || "Chưa cập nhật";
  const deviceCode = payload.deviceCode ? ` (${payload.deviceCode})` : "";
  const heading = payload.isTest ? "KIỂM TRA THÔNG BÁO" : "THÔNG BÁO CẢNH BÁO";
  const lines = [
    heading,
    `Mức độ: ${severity}`,
    `Thiết bị: ${deviceName}${deviceCode}`,
    `Vị trí: ${location}`,
    `Cảm biến: ${sensorLabel}`,
    `Giá trị ghi nhận: ${formatValue(payload.sensorValue, unit)}`,
    `Điều kiện kích hoạt: ${operator} ${formatValue(payload.threshold, unit)}`
  ];

  if (payload.message) {
    lines.push(`Nội dung: ${payload.message}`);
  }

  lines.push(`Thời gian: ${formatAlertDate(payload.triggeredAt)}`);

  if (payload.isTest) {
    lines.push("Đây là thông báo thử nghiệm, không phải cảnh báo phát sinh từ cảm biến.");
  }

  return lines.join("\n");
}

function buildDefaultAlertMessage(payload) {
  const sensorType = payload.sensorType || payload.alertType;
  const unit = getSensorUnit(sensorType, payload.device);
  const operator = OPERATOR_LABELS[payload.operator] || payload.operator || "không xác định";
  return `${getSensorLabel(sensorType)} trên thiết bị "${payload.deviceName || "Chưa xác định"}" ghi nhận ${formatValue(payload.sensorValue, unit)}; điều kiện cảnh báo: ${operator} ${formatValue(payload.threshold, unit)}.`;
}

module.exports = {
  buildDefaultAlertMessage,
  formatAlertNotification,
  formatAlertSubject,
  getSensorLabel,
  getSensorUnit
};
