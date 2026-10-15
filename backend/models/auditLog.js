const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "AuditLog",
    {
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id"
      },
      action: {
        type: DataTypes.STRING(100),
        allowNull: false,
        comment: "alert_acknowledged, alert_resolved, device_controlled, permission_changed, etc."
      },
      resourceType: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: "resource_type",
        comment: "alert, device, user, rule, schedule, etc."
      },
      resourceId: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: "resource_id"
      },
      details: {
        type: DataTypes.JSON,
        allowNull: true,
        comment: "Additional context about the action"
      },
      ipAddress: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: "ip_address"
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "created_at"
      }
    },
    {
      tableName: "audit_logs",
      underscored: true,
      timestamps: false
    }
  );
