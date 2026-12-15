const { DataTypes } = require("sequelize");

module.exports = (sequelize) => sequelize.define("ControlMethod", {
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
  controlType: {
    type: DataTypes.STRING(50),
    allowNull: false,
    field: "control_type"
  },
  actuatorCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    field: "actuator_count"
  },
  pwmChannelCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    field: "pwm_channel_count"
  },
  configuration: {
    type: DataTypes.JSON,
    allowNull: true
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: "is_active"
  }
}, {
  tableName: "control_methods",
  underscored: true,
  timestamps: true
});
