const {
  buildDefaultAlertMessage,
  formatAlertNotification,
  formatAlertSubject
} = require("../services/alertNotificationFormatter");

describe("alert notification formatter", () => {
  const alert = {
    deviceName: "Phòng khách",
    deviceCode: "TEMP-01",
    location: "Tầng 1",
    severity: "critical",
    sensorType: "temperature",
    sensorValue: 52.5,
    threshold: 50,
    operator: ">=",
    message: "Nhiệt độ vượt ngưỡng đã cài đặt.",
    triggeredAt: new Date("2026-11-02T10:00:00.000Z")
  };

  test("formats a clear notification without decorative icons", () => {
    const message = formatAlertNotification(alert);

    expect(message).toContain("THÔNG BÁO CẢNH BÁO");
    expect(message).toContain("Mức độ: Nghiêm trọng");
    expect(message).toContain("Thiết bị: Phòng khách (TEMP-01)");
    expect(message).toContain("Cảm biến: Nhiệt độ");
    expect(message).toContain("Giá trị ghi nhận: 52,5 °C");
    expect(message).toContain("Điều kiện kích hoạt: lớn hơn hoặc bằng 50 °C");
    expect(message).toContain("Nội dung: Nhiệt độ vượt ngưỡng đã cài đặt.");
    expect(message).not.toMatch(/[🚨📟📍⚠️📈🎯📝⏰]/u);
  });

  test("uses a configured sensor unit and identifies test messages", () => {
    const message = formatAlertNotification({
      ...alert,
      isTest: true,
      sensorType: "custom_sensor",
      sensorValue: 12,
      threshold: 10,
      device: { components: { sensors: [{ type: "custom_sensor", unit: "V" }] } }
    });

    expect(message).toContain("KIỂM TRA THÔNG BÁO");
    expect(message).toContain("Cảm biến: custom_sensor");
    expect(message).toContain("Giá trị ghi nhận: 12 V");
    expect(message).toContain("Điều kiện kích hoạt: lớn hơn hoặc bằng 10 V");
    expect(message).toContain("không phải cảnh báo phát sinh từ cảm biến");
  });

  test("builds a localized subject and default alert description", () => {
    expect(formatAlertSubject(alert)).toBe("Cảnh báo - Nghiêm trọng - Phòng khách - Nhiệt độ");
    expect(buildDefaultAlertMessage(alert)).toBe(
      'Nhiệt độ trên thiết bị "Phòng khách" ghi nhận 52,5 °C; điều kiện cảnh báo: lớn hơn hoặc bằng 50 °C.'
    );
  });
});
