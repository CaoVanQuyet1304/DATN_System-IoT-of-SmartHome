const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define(
    "DeviceGroup",
    {
      name: { type: DataTypes.STRING(100), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      color: { type: DataTypes.STRING(7), allowNull: false, defaultValue: "#005B71" },
      icon: { type: DataTypes.STRING(50), allowNull: false, defaultValue: "bi-house" },
      parentId: { type: DataTypes.INTEGER, allowNull: true, field: "parent_id" },
      sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: "sort_order" },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: "is_active" }
    },
    {
      tableName: "device_groups",
      underscored: true,
      indexes: [{ fields: ["name"] }, { fields: ["parent_id"] }, { fields: ["is_active"] }]
    }
  );
