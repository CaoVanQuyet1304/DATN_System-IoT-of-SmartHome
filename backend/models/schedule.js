const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Schedule = sequelize.define("Schedule", {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    cronExpression: {
      type: DataTypes.STRING(50),
      allowNull: false,
      field: "cron_expression"
    },
    actionDeviceId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "action_device_id"
    },
    actionPayload: {
      type: DataTypes.JSON,
      allowNull: false,
      field: "action_payload"
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: "is_active"
    }
  }, {
    tableName: "schedules",
    underscored: true,
    timestamps: true
  });

  return Schedule;
};
