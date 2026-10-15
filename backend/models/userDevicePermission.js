const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "UserDevicePermission",
    {
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id"
      },
      deviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "device_id"
      },
      permission: {
        type: DataTypes.ENUM("view", "control"),
        allowNull: false,
        defaultValue: "view",
        comment: "view: xem dữ liệu, control: điều khiển thiết bị"
      },
      grantedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "granted_by",
        comment: "ID của admin cấp quyền"
      },
      grantedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "granted_at"
      }
    },
    {
      tableName: "user_device_permissions",
      underscored: true,
      timestamps: false,
      indexes: [
        {
          unique: true,
          fields: ["user_id", "device_id", "permission"]
        },
        {
          fields: ["user_id"]
        },
        {
          fields: ["device_id"]
        }
      ]
    }
  );
