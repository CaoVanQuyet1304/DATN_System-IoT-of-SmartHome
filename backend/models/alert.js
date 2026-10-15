const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "Alert",
    {
      deviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "device_id"
      },
      alertType: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "fire",
        field: "alert_type"
      },
      severity: {
        type: DataTypes.ENUM("info", "warning", "critical"),
        allowNull: false,
        defaultValue: "warning"
      },
      message: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      dataSnapshot: {
        type: DataTypes.JSON,
        field: "data_snapshot"
      },
      telegramSent: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "telegram_sent"
      },
      emailSent: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "email_sent"
      },
      status: {
        type: DataTypes.ENUM("new", "acknowledged", "resolved"),
        allowNull: false,
        defaultValue: "new",
        field: "status"
      },
      acknowledgedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "acknowledged_at"
      },
      acknowledgedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "acknowledged_by"
      },
      acknowledgedNote: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "acknowledged_note"
      },
      triggeredAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "triggered_at"
      },
      resolvedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "resolved_at"
      },
      resolvedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "resolved_by"
      },
      resolvedNote: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "resolved_note"
      }
    },
    {
      tableName: "alerts",
      underscored: true,
      timestamps: false
    }
  );
