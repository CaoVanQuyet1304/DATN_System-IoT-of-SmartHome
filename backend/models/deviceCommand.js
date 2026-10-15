const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "DeviceCommand",
    {
      commandId: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true,
        field: "command_id"
      },
      deviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "device_id"
      },
      action: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      payload: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {}
      },
      status: {
        type: DataTypes.ENUM("pending", "sent", "acked", "failed", "timeout"),
        allowNull: false,
        defaultValue: "pending"
      },
      ackTopic: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "ack_topic"
      },
      responsePayload: {
        type: DataTypes.JSON,
        allowNull: true,
        field: "response_payload"
      },
      errorMessage: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "error_message"
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "expires_at"
      },
      sentAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "sent_at"
      },
      ackedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "acked_at"
      },
      failedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "failed_at"
      }
    },
    {
      tableName: "device_commands",
      underscored: true
    }
  );
