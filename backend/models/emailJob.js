const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const EmailJob = sequelize.define(
    "EmailJob",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },
      alertId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: "alert_id"
      },
      deviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "device_id"
      },
      toEmail: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "to_email"
      },
      subject: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      body: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      status: {
        type: DataTypes.ENUM("pending", "processing", "sent", "failed"),
        allowNull: false,
        defaultValue: "pending"
      },
      retryCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        field: "retry_count"
      },
      maxRetries: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 5,
        field: "max_retries"
      },
      nextAttemptAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "next_attempt_at"
      },
      lastError: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "last_error"
      }
    },
    {
      tableName: "email_jobs",
      underscored: true
    }
  );

  return EmailJob;
};

