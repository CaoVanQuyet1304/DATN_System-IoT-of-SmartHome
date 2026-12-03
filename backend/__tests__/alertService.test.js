jest.mock("../models", () => ({
  Alert: { findOne: jest.fn(), create: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../services/telegramService", () => ({ sendAlertNotification: jest.fn() }));
jest.mock("../services/settingsService", () => ({ getEffectiveSettings: jest.fn() }));
jest.mock("../services/emailQueueService", () => ({ enqueueEmailJobForAlert: jest.fn() }));

const { Alert } = require("../models");
const { sendAlertNotification } = require("../services/telegramService");
const { getEffectiveSettings } = require("../services/settingsService");
const { maybeCreateAlert } = require("../services/alertService");

describe("alertService configured thresholds", () => {
  const device = {
    id: 8,
    name: "Sensor",
    deviceCode: "SENSOR-08",
    toJSON: () => ({ id: 8, name: "Sensor" })
  };
  let createdAlert;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
    createdAlert = {
      message: "Alert",
      toJSON: () => ({ id: 1 }),
      update: jest.fn().mockResolvedValue(undefined)
    };
    Alert.findOne.mockResolvedValue(null);
    Alert.create.mockResolvedValue(createdAlert);
    sendAlertNotification.mockResolvedValue(false);
    getEffectiveSettings.mockResolvedValue({
      effective: {
        telegramEnabled: true,
        alertOptions: { globalMute: false, triggerDelay: 0, logicEngine: "or" },
        alertRules: [
          { sensorType: "temperature", operator: ">=", threshold: 30, severity: "warning", cooldownSeconds: 0 },
          { sensorType: "temperature", operator: ">", threshold: 40, severity: "critical", cooldownSeconds: 0 }
        ]
      }
    });
  });

  test("creates only the highest-severity alert when multiple thresholds match", async () => {
    await maybeCreateAlert(device, { temperature: 41 });

    expect(Alert.create).toHaveBeenCalledTimes(1);
    expect(Alert.create).toHaveBeenCalledWith(expect.objectContaining({
      severity: "critical",
      dataSnapshot: expect.objectContaining({ threshold: 40 })
    }));
  });

  test("keeps the critical boundary itself in the warning range", async () => {
    await maybeCreateAlert(device, { temperature: 40 });

    expect(Alert.create).toHaveBeenCalledTimes(1);
    expect(Alert.create).toHaveBeenCalledWith(expect.objectContaining({
      severity: "warning",
      dataSnapshot: expect.objectContaining({ threshold: 30 })
    }));
  });

  test("waits for the configured confirmation delay before creating an alert", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const delayDevice = { ...device, id: 9 };
    getEffectiveSettings.mockResolvedValue({
      effective: {
        telegramEnabled: true,
        alertOptions: { globalMute: false, triggerDelay: 1000, logicEngine: "or" },
        alertRules: [
          { sensorType: "temperature", operator: ">=", threshold: 30, severity: "warning", cooldownSeconds: 0 }
        ]
      }
    });

    await maybeCreateAlert(delayDevice, { temperature: 35 });
    expect(Alert.create).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1000);
    await maybeCreateAlert(delayDevice, { temperature: 35 });
    expect(Alert.create).toHaveBeenCalledTimes(1);
  });

  test("AND requires every numeric sensor in the telemetry message to breach a rule", async () => {
    getEffectiveSettings.mockResolvedValue({
      effective: {
        telegramEnabled: true,
        alertOptions: { globalMute: false, triggerDelay: 0, logicEngine: "and" },
        alertRules: [
          { sensorType: "temperature", operator: ">=", threshold: 30, severity: "warning", cooldownSeconds: 0 },
          { sensorType: "humidity", operator: ">=", threshold: 80, severity: "warning", cooldownSeconds: 0 }
        ]
      }
    });

    await maybeCreateAlert(device, { temperature: 35, humidity: 50 });

    expect(Alert.create).not.toHaveBeenCalled();
  });
});
