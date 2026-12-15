const { DataTypes } = require("sequelize");

module.exports = (sequelize) => sequelize.define(
  "NotificationSetting",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "user_id"
    },
    alertNew: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "alert_new"
    },
    deviceOffline: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "alert_device_offline"
    },
    deviceOnline: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "alert_device_online"
    },
    emailEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "email_enabled"
    },
    emailAddress: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "email_address"
    },
    emailFrequency: {
      type: DataTypes.ENUM("immediate", "hourly", "daily"),
      allowNull: false,
      defaultValue: "immediate",
      field: "email_frequency"
    },
    telegramEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "telegram_enabled"
    },
    telegramToken: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "telegram_token"
    },
    telegramChatId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "telegram_chat_id"
    },
    quietHoursEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "quiet_hours_enabled"
    },
    quietHoursStart: {
      type: DataTypes.TIME,
      allowNull: false,
      defaultValue: "22:00:00",
      field: "quiet_hours_start"
    },
    quietHoursEnd: {
      type: DataTypes.TIME,
      allowNull: false,
      defaultValue: "07:00:00",
      field: "quiet_hours_end"
    },
    quietDays: {
      type: DataTypes.STRING(100),
      allowNull: true,
      defaultValue: "mon,tue,wed,thu,fri",
      field: "quiet_days"
    }
  },
  {
    tableName: "notification_settings",
    underscored: true,
    indexes: [{ unique: true, fields: ["user_id"] }]
  }
);
