jest.mock("../models", () => ({
  NotificationSetting: {
    findOrCreate: jest.fn()
  }
}));

const { NotificationSetting } = require("../models");
const {
  getMyNotificationSettings,
  updateMyNotificationSettings
} = require("../controllers/notificationSettingsController");

function makeResponse() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn()
  };
}

describe("per-user notification settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("loads settings only for the authenticated account", async () => {
    const settings = {
      toJSON: () => ({
        alertNew: true,
        deviceOffline: true,
        deviceOnline: false,
        emailEnabled: false,
        emailAddress: null,
        emailFrequency: "immediate",
        telegramEnabled: false,
        telegramToken: null,
        telegramChatId: null,
        quietHoursEnabled: false,
        quietHoursStart: "22:00:00",
        quietHoursEnd: "07:00:00",
        quietDays: "mon,tue"
      })
    };
    NotificationSetting.findOrCreate.mockResolvedValue([settings, true]);
    const req = { user: { id: 17 } };
    const res = makeResponse();

    await getMyNotificationSettings(req, res, jest.fn());

    expect(NotificationSetting.findOrCreate).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 17 }
    }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
        quietDays: ["mon", "tue"]
      })
    }));
  });

  test("saves settings to the authenticated account and normalizes quiet days", async () => {
    const settings = {
      update: jest.fn().mockResolvedValue(undefined),
      toJSON: () => ({
        alertNew: false,
        deviceOffline: true,
        deviceOnline: false,
        emailEnabled: true,
        emailAddress: "user@example.com",
        emailFrequency: "daily",
        telegramEnabled: false,
        telegramToken: null,
        telegramChatId: null,
        quietHoursEnabled: true,
        quietHoursStart: "22:00:00",
        quietHoursEnd: "07:00:00",
        quietDays: "sat,sun"
      })
    };
    NotificationSetting.findOrCreate.mockResolvedValue([settings, false]);
    const req = {
      user: { id: 17 },
      body: {
        alertNew: false,
        emailEnabled: true,
        emailAddress: "user@example.com",
        emailFrequency: "daily",
        quietHoursEnabled: true,
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
        quietDays: ["sat", "sun"]
      }
    };
    const res = makeResponse();

    await updateMyNotificationSettings(req, res, jest.fn());

    expect(NotificationSetting.findOrCreate).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 17 }
    }));
    expect(settings.update).toHaveBeenCalledWith(expect.objectContaining({
      quietDays: "sat,sun"
    }));
    expect(settings.update).not.toHaveBeenCalledWith(expect.objectContaining({ userId: 17 }));
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test("rejects invalid notification email addresses", async () => {
    const req = { user: { id: 17 }, body: { emailAddress: "not-an-email" } };
    const res = makeResponse();

    await updateMyNotificationSettings(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(NotificationSetting.findOrCreate).not.toHaveBeenCalled();
  });

  test("rejects attempts to select another account's settings", async () => {
    const req = { user: { id: 17 }, body: { userId: 99, alertNew: false } };
    const res = makeResponse();

    await updateMyNotificationSettings(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(NotificationSetting.findOrCreate).not.toHaveBeenCalled();
  });
});
