const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "AlertThreshold",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },
      deviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "device_id"
      },
      dataType: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: "data_type"
      },
      conditionOp: {
        type: DataTypes.STRING(10),
        allowNull: false,
        field: "condition_op"
      },
      thresholdValue: {
        type: DataTypes.DECIMAL(12, 4),
        allowNull: false,
        field: "threshold_value"
      },
      severity: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "warning"
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_active"
      }
    },
    {
      tableName: "alert_thresholds",
      underscored: true
    }
  );
