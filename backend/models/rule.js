const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Rule = sequelize.define("Rule", {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    triggerDeviceId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "trigger_device_id"
    },
    triggerDataType: {
      type: DataTypes.STRING(50),
      allowNull: false,
      field: "trigger_data_type"
    },
    conditionOp: {
      type: DataTypes.ENUM(">", "<", "==", ">=", "<="),
      allowNull: false,
      field: "condition_op"
    },
    threshold: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false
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
    },
    isOneTime: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "is_one_time"
    },
    executionCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "execution_count"
    },
    lastExecutedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "last_executed_at"
    }
  }, {
    tableName: "rules",
    underscored: true,
    timestamps: true
  });

  return Rule;
};
