const { DataTypes } = require("sequelize");

/**
 * Danh sách thiết bị đã bị xóa khỏi hệ thống.
 * Dùng để chặn cơ chế zero-touch enrollment tự thêm lại thiết bị chính hãng
 * sau khi người dùng đã chủ động xóa nó. Khi admin thêm lại thiết bị thủ công,
 * bản ghi này sẽ được gỡ bỏ.
 */
module.exports = (sequelize) =>
  sequelize.define(
    "RevokedDevice",
    {
      deviceCode: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        field: "device_code",
        comment: "Mã thiết bị đã bị xóa — không cho tự động thêm lại"
      },
      deviceName: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: "device_name"
      },
      revokedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "revoked_by",
        comment: "ID người dùng đã xóa thiết bị"
      },
      reason: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      revokedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "revoked_at"
      }
    },
    {
      tableName: "revoked_devices",
      underscored: true,
      timestamps: false
    }
  );
