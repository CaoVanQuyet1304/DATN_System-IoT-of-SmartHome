jest.mock("../models", () => ({
  Device: {
    findByPk: jest.fn()
  },
  NotificationSetting: {
    findOne: jest.fn()
  },
  UserDevicePermission: {
    findOne: jest.fn()
  }
}));

jest.mock("../services/telegramService", () => ({
  sendAlertNotification: jest.fn()
}));

const { Device, NotificationSetting, UserDevicePermission } = require("../models");
const { sendAlertNotification } = require("../services/telegramService");
const { testTelegram } = require("../controllers/telegramController");

function makeResponse() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn()
  };
}

describe("personal Telegram test", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("sends a test using the current user's Telegram credentials", async () => {
    NotificationSetting.findOne.mockResolvedValue({
      telegramEnabled: true,
      telegramToken: "user-bot-token",
      telegramChatId: "user-chat-id"
    });
    UserDevicePermission.findOne.mockResolvedValue({ id: 4 });
    Device.findByPk.mockResolvedValue({
      id: 8,
      deviceCode: "KITCHEN-01",
      name: "Kitchen sensor",
      location: "Kitchen"
    });
    sendAlertNotification.mockResolvedValue(true);
    const req = {
      user: { id: 12, role: "user" },
      body: { deviceId: 8, sensorType: "temperature" }
    };
    const res = makeResponse();

    await testTelegram(req, res);

    expect(sendAlertNotification).toHaveBeenCalledWith(
      expect.objectContaining({ deviceId: 8 }),
      { botToken: "user-bot-token", chatId: "user-chat-id" }
    );
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test("does not test a device the current user cannot access", async () => {
    NotificationSetting.findOne.mockResolvedValue({
      telegramEnabled: true,
      telegramToken: "user-bot-token",
      telegramChatId: "user-chat-id"
    });
    UserDevicePermission.findOne.mockResolvedValue(null);
    const req = {
      user: { id: 12, role: "user" },
      body: { deviceId: 8 }
    };
    const res = makeResponse();

    await testTelegram(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(Device.findByPk).not.toHaveBeenCalled();
    expect(sendAlertNotification).not.toHaveBeenCalled();
  });
});
