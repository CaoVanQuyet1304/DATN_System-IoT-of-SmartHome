const Joi = require("joi");
const { NotificationSetting } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

const DEFAULT_SETTINGS = {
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
  quietDays: "mon,tue,wed,thu,fri"
};

const settingsSchema = Joi.object({
  alertNew: Joi.boolean(),
  deviceOffline: Joi.boolean(),
  deviceOnline: Joi.boolean(),
  emailEnabled: Joi.boolean(),
  emailAddress: Joi.string().email().max(255).allow("", null),
  emailFrequency: Joi.string().valid("immediate", "hourly", "daily"),
  telegramEnabled: Joi.boolean(),
  telegramToken: Joi.string().max(255).allow("", null),
  telegramChatId: Joi.string().max(100).allow("", null),
  quietHoursEnabled: Joi.boolean(),
  quietHoursStart: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  quietHoursEnd: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  quietDays: Joi.array().items(
    Joi.string().valid("mon", "tue", "wed", "thu", "fri", "sat", "sun")
  ).unique()
}).min(1).unknown(false);

function serializeSettings(settings) {
  const record = settings.toJSON();
  return {
    alertNew: record.alertNew,
    deviceOffline: record.deviceOffline,
    deviceOnline: record.deviceOnline,
    emailEnabled: record.emailEnabled,
    emailAddress: record.emailAddress || "",
    emailFrequency: record.emailFrequency,
    telegramEnabled: record.telegramEnabled,
    telegramToken: record.telegramToken || "",
    telegramChatId: record.telegramChatId || "",
    quietHoursEnabled: record.quietHoursEnabled,
    quietHoursStart: String(record.quietHoursStart).slice(0, 5),
    quietHoursEnd: String(record.quietHoursEnd).slice(0, 5),
    quietDays: record.quietDays ? record.quietDays.split(",") : []
  };
}

const getMyNotificationSettings = asyncHandler(async (req, res) => {
  const [settings] = await NotificationSetting.findOrCreate({
    where: { userId: req.user.id },
    defaults: { userId: req.user.id, ...DEFAULT_SETTINGS }
  });

  res.json({ success: true, data: serializeSettings(settings) });
});

const updateMyNotificationSettings = asyncHandler(async (req, res) => {
  const { error, value } = settingsSchema.validate(req.body, {
    abortEarly: false,
    convert: true,
    stripUnknown: true
  });

  if (error) {
    return res.status(400).json({
      success: false,
      message: "Cài đặt thông báo không hợp lệ",
      errors: error.details.map(({ path, message }) => ({
        field: path.join("."),
        message
      }))
    });
  }

  const updates = { ...value };
  if (Object.prototype.hasOwnProperty.call(updates, "quietDays")) {
    updates.quietDays = updates.quietDays.join(",");
  }
  if (updates.emailAddress === "") updates.emailAddress = null;
  if (updates.telegramToken === "") updates.telegramToken = null;
  if (updates.telegramChatId === "") updates.telegramChatId = null;

  const [settings] = await NotificationSetting.findOrCreate({
    where: { userId: req.user.id },
    defaults: { userId: req.user.id, ...DEFAULT_SETTINGS }
  });
  await settings.update(updates);

  res.json({
    success: true,
    message: "Đã lưu cài đặt thông báo cho tài khoản",
    data: serializeSettings(settings)
  });
});

module.exports = {
  getMyNotificationSettings,
  updateMyNotificationSettings
};
