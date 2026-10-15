const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "SensorData",
    {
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
      dataValue: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: "data_value"
      },
      unit: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: "unit"
      },
      receivedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "received_at"
      }
    },
    {
      tableName: "sensor_data",
      underscored: true,
      timestamps: false
    }
  );
