const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Setting = sequelize.define(
    "Setting",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },
      deviceId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "device_id"
      },
      settingKey: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: "setting_key"
      },
      settingValue: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: "setting_value"
      },
      settingType: {
        type: DataTypes.ENUM("string", "number", "boolean", "json"),
        allowNull: false,
        defaultValue: "string",
        field: "setting_type"
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "description"
      }
    },
    {
      tableName: "settings",
      underscored: true,
      indexes: [
        {
          unique: true,
          fields: ["device_id", "setting_key"]
        }
      ]
    }
  );

  return Setting;
};
