const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const CommandTemplate = sequelize.define("CommandTemplate", {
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
    action: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    payload: {
      type: DataTypes.JSON,
      allowNull: false
    },
    deviceType: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: "device_type"
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: "is_active"
    }
  }, {
    tableName: "command_templates",
    underscored: true,
    timestamps: true
  });

  return CommandTemplate;
};
