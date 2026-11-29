const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Device = sequelize.define(
    "Device",
    {
      deviceCode: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        field: "device_code"
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      location: {
        type: DataTypes.STRING(150),
        allowNull: true
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      imageUrl: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "image_url"
      },
      isOnline: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "is_online"
      },
      lastStatus: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "offline",
        field: "last_status"
      },
      lastSeenAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "last_seen_at"
      },
      deviceType: {
        type: DataTypes.ENUM(
          "sensor_node",
          "actuator",
          "hybrid",
          "sensor",
          "gateway",
          "camera",
          "utility",
          "device"
        ),
        allowNull: false,
        defaultValue: "sensor_node",
        field: "device_type"
      },
      components: {
        type: DataTypes.JSON,
        allowNull: true,
        comment: "List of hardware components: actuators, sensors, pwmChannels"
      },
      batteryLevel: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "battery_level",
        comment: "Battery percentage 0-100"
      },
      powerStatus: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: "power_status",
        comment: "AC, Battery, Solar"
      },
      firmwareVersion: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: "firmware_version"
      },
      ipAddress: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: "ip_address"
      },
      macAddress: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: "mac_address"
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_active"
      },
      authToken: {
        type: DataTypes.STRING(64),
        allowNull: true,
        field: "auth_token",
        comment: "Token bắt buộc để xác thực thiết bị khi gửi MQTT"
      }
    },
    {
      tableName: "devices",
      underscored: true
    }
  );

  const toJSON = Device.prototype.toJSON;
  Device.prototype.toJSON = function () {
    const values = toJSON.call(this);
    delete values.authToken;
    return values;
  };

  return Device;
};
