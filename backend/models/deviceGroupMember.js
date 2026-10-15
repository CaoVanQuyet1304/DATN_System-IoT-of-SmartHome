const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "DeviceGroupMember",
    {
      deviceId: { type: DataTypes.INTEGER, allowNull: false, field: "device_id" },
      groupId: { type: DataTypes.INTEGER, allowNull: false, field: "group_id" },
      addedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: "added_at" }
    },
    {
      tableName: "device_group_members",
      underscored: true,
      timestamps: false,
      indexes: [
        { unique: true, fields: ["device_id", "group_id"] },
        { fields: ["device_id"] },
        { fields: ["group_id"] }
      ]
    }
  );
