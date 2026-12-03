jest.mock("../models", () => ({
  Setting: { findAll: jest.fn() },
  AlertThreshold: { findAll: jest.fn() }
}));

const { Setting, AlertThreshold } = require("../models");
const { getEffectiveSettings, invalidateSettingsCache } = require("../services/settingsService");

describe("effective threshold settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    invalidateSettingsCache();
    Setting.findAll.mockResolvedValue([]);
  });

  test("uses persisted per-device thresholds as the active alert rules", async () => {
    AlertThreshold.findAll.mockResolvedValue([
      { dataType: "temperature", conditionOp: "<=", thresholdValue: "0", severity: "critical" },
      { dataType: "temperature", conditionOp: ">", thresholdValue: "40", severity: "critical" },
      { dataType: "temperature", conditionOp: ">=", thresholdValue: "36", severity: "warning" }
    ]);

    const settings = await getEffectiveSettings(8);

    expect(settings.effective.alertRules).toEqual(expect.arrayContaining([
      expect.objectContaining({
        sensorType: "temperature",
        operator: ">",
        threshold: 40,
        severity: "critical"
      }),
      expect.objectContaining({
        sensorType: "temperature",
        operator: ">=",
        threshold: 36,
        severity: "warning"
      })
    ]));
    expect(settings.effective.alertRules).toHaveLength(2);
    expect(settings.effective.alertOptions).toEqual({
      globalMute: false,
      triggerDelay: 500,
      logicEngine: "or"
    });
  });
});
