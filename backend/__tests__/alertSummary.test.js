jest.mock("../models", () => ({
  Alert: { count: jest.fn() },
  Device: {},
  User: {},
  AuditLog: {},
  UserDevicePermission: { findAll: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../utils/appError", () => ({
  ErrorTypes: {
    Forbidden: () => new Error("Forbidden"),
    NotFound: () => new Error("Not found"),
    BadRequest: () => new Error("Bad request"),
    Unauthorized: () => new Error("Unauthorized")
  }
}));

const { Alert, UserDevicePermission } = require("../models");
const { getAlertSummary } = require("../controllers/alertController");
const { Op } = require("sequelize");

describe("getAlertSummary", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns database-wide counts for an administrator", async () => {
    Alert.count.mockResolvedValueOnce(245)
      .mockResolvedValueOnce(50)
      .mockResolvedValueOnce(80)
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(35)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(90)
      .mockResolvedValueOnce(70);
    const res = { json: jest.fn() };
    const next = jest.fn();

    await getAlertSummary({ user: { role: "admin" } }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(Alert.count).toHaveBeenCalledTimes(9);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        total: 245,
        new: 50,
        pending: 80,
        criticalPending: 12,
        resolvedToday: 20,
        todayTotal: 35,
        todayResolved: 10,
        thisWeek: 90,
        lastWeek: 70
      }
    });
  });

  test("limits summary counts to the user's assigned devices", async () => {
    UserDevicePermission.findAll.mockResolvedValue([{ deviceId: 7 }, { deviceId: 9 }]);
    Alert.count.mockResolvedValue(0);
    const res = { json: jest.fn() };

    await getAlertSummary({ user: { id: 3, role: "user" } }, res, jest.fn());

    expect(Alert.count).toHaveBeenCalledTimes(9);
    for (const [{ where }] of Alert.count.mock.calls) {
      expect(where.deviceId[Op.in]).toEqual([7, 9]);
    }
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        total: 0,
        new: 0,
        pending: 0,
        criticalPending: 0,
        resolvedToday: 0,
        todayTotal: 0,
        todayResolved: 0,
        thisWeek: 0,
        lastWeek: 0
      }
    });
  });
});
