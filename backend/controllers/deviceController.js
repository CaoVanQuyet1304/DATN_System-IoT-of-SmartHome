const { Device, SensorData, AuditLog, DeviceGroup, DeviceGroupMember, RevokedDevice, sequelize } = require("../models");
const { Op } = require("sequelize");
const asyncHandler = require("../utils/asyncHandler");
const { mergeDeviceComponents } = require("../utils/deviceComponents");
const { syncControlMethods } = require("../services/controlMethodService");
const { deriveDeviceToken } = require("../utils/deviceEnrollment");
const { publishDeviceCommand } = require("../services/mqttService");

function pickDevicePayload(payload = {}) {
  // Loại bỏ các trường được quản lý bởi hệ thống (forbidden fields)
  const {
    isOnline, lastStatus, lastSeenAt, createdAt, updatedAt, id,
    ...allowedFields
  } = payload;

  const data = {
    deviceCode: allowedFields.deviceCode,
    name: allowedFields.name,
    location: allowedFields.location || null,
    deviceType: allowedFields.deviceType || 'sensor_node',
    description: allowedFields.description || null,
    imageUrl: allowedFields.imageUrl || null,
    batteryLevel: allowedFields.batteryLevel ?? null,
    powerStatus: allowedFields.powerStatus || null,
    firmwareVersion: allowedFields.firmwareVersion || null,
    ipAddress: allowedFields.ipAddress || null,
    macAddress: allowedFields.macAddress || null,
    isActive: allowedFields.isActive !== undefined ? allowedFields.isActive : true
  };

  if (Object.prototype.hasOwnProperty.call(allowedFields, "components")) {
    data.components = allowedFields.components;
  }

  return data;
}

const getDevices = asyncHandler(async (req, res) => {
  const where = req.user?.role === "admin"
    ? {}
    : { id: { [Op.in]: req.accessibleDeviceIds || [] } };
  const devices = await Device.findAll({
    where,
    include: [{ model: DeviceGroup, as: "groups", attributes: ["id", "name", "color", "icon", "parentId"], through: { attributes: [] } }],
    order: [["name", "ASC"]]
  });

  res.json({
    success: true,
    data: devices
  });
});

const getDeviceHistory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const limit    = Math.min(Number(req.query.limit || 20), 200);
  const dataType = req.query.dataType;

  const where = { deviceId: id };
  if (dataType) where.dataType = dataType;

  // Lấy DESC để có bản ghi mới nhất, đảo ngược để chart vẽ theo thứ tự thời gian
  const history = await SensorData.findAll({
    where,
    order: [["receivedAt", "DESC"]],
    limit
  });

  res.json({
    success: true,
    data: {
      deviceId: id,
      history: history.reverse()
    }
  });
});

const controlDevice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action, payload } = req.body;

  const device = await Device.findByPk(id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }

  // Generic control payload
  const mqttPayload = {
    action,
    payload: payload || {},
    timestamp: new Date().toISOString()
  };

  const command = await publishDeviceCommand(device, mqttPayload);

  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "device_control",
        resourceType: "device",
        resourceId: String(id),
        details: { deviceCode: device.deviceCode, action, payload },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Device control: ${device.deviceCode} - ${action} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating device_control log:", err.message);
    }
  }

  res.json({
    success: true,
    message: `Đã tiếp nhận lệnh ${action} cho thiết bị ${device.deviceCode}`,
    data: command
  });
});

const getDeviceById = asyncHandler(async (req, res) => {
  const device = await Device.findByPk(req.params.id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }
  res.json({ success: true, data: device });
});

const createDevice = asyncHandler(async (req, res) => {
  try {
    console.log('[DeviceController] Create request body:', JSON.stringify(req.body, null, 2));
    const payload = pickDevicePayload(req.body);
    console.log('[DeviceController] Payload after pick:', JSON.stringify(payload, null, 2));

    // Gán token danh tính dẫn xuất từ khoá nhà máy — khớp với token nạp sẵn trong firmware,
    // nên thiết bị gửi dữ liệu được ngay mà không cần nạp token thủ công.
    payload.authToken = deriveDeviceToken(payload.deviceCode);
    const groupIds = Array.isArray(req.body.groupIds)
      ? [...new Set(req.body.groupIds.map(Number).filter(id => Number.isInteger(id) && id > 0))]
      : [];

    const device = await sequelize.transaction(async transaction => {
      const createdDevice = await Device.create(payload, { transaction });
      await syncControlMethods(createdDevice.id, createdDevice.components, transaction);
      if (groupIds.length) {
        const validGroups = await DeviceGroup.findAll({
          where: { id: { [Op.in]: groupIds }, isActive: true },
          attributes: ['id'],
          transaction
        });
        await DeviceGroupMember.bulkCreate(
          validGroups.map(group => ({ deviceId: createdDevice.id, groupId: group.id })),
          { transaction }
        );
      }
      return createdDevice;
    });

    // Admin chủ động thêm lại thiết bị: gỡ khỏi danh sách đã xóa để cho phép hoạt động trở lại.
    if (RevokedDevice) {
      await RevokedDevice.destroy({ where: { deviceCode: device.deviceCode } });
    }

    // Audit log
    if (AuditLog && req.user) {
      try {
        await AuditLog.create({
          userId: req.user.id,
          action: "device_created",
          resourceType: "device",
          resourceId: String(device.id),
          details: { deviceCode: device.deviceCode, name: device.name },
          ipAddress: req.ip
        });
        console.log(`[AuditLog] Device created: ${device.deviceCode} by user ${req.user.id}`);
      } catch (err) {
        console.error("[AuditLog] Error creating device_created log:", err.message);
      }
    }

    // Token đã được sinh và lưu trong DB; không trả về cho client.
    res.status(201).json({ success: true, data: device });
  } catch (error) {
    console.error('[DeviceController] Create device error:', error.name, error.message);
    if (error.errors) {
      console.error('[DeviceController] Validation errors:', JSON.stringify(error.errors, null, 2));
    }
    // Xử lý lỗi unique constraint
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || 'field';
      return res.status(400).json({
        success: false,
        message: `Thiết bị với ${field === 'device_code' ? 'mã' : field} này đã tồn tại`
      });
    }
    // Xử lý lỗi validation
    if (error.name === 'SequelizeValidationError') {
      const messages = error.errors?.map(e => `${e.path}: ${e.message}`).join(', ');
      return res.status(400).json({
        success: false,
        message: `Dữ liệu không hợp lệ: ${messages}`
      });
    }
    throw error;
  }
});

const updateDevice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  console.log('[DeviceController] Update request:', { id, body: req.body });
  
  const device = await Device.findByPk(id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }
  const oldData = { ...device.toJSON() };
  const payload = pickDevicePayload(req.body);
  if (Object.prototype.hasOwnProperty.call(payload, "components")) {
    payload.components = mergeDeviceComponents(device.components, payload.components);
  }
  console.log('[DeviceController] Payload after pick:', payload);
  
  await sequelize.transaction(async transaction => {
    await device.update(payload, { transaction });
    if (Object.prototype.hasOwnProperty.call(payload, "components")) {
      await syncControlMethods(device.id, payload.components, transaction);
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'groupIds')) {
      const groupIds = Array.isArray(req.body.groupIds)
        ? [...new Set(req.body.groupIds.map(Number).filter(id => Number.isInteger(id) && id > 0))]
        : [];

      await DeviceGroupMember.destroy({ where: { deviceId: device.id }, transaction });
      if (groupIds.length) {
        const validGroups = await DeviceGroup.findAll({
          where: { id: { [Op.in]: groupIds }, isActive: true },
          attributes: ['id'],
          transaction
        });
        await DeviceGroupMember.bulkCreate(
          validGroups.map(group => ({ deviceId: device.id, groupId: group.id })),
          { transaction }
        );
      }
    }
  });
  console.log('[DeviceController] Device updated successfully:', device.toJSON());
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "device_updated",
        resourceType: "device",
        resourceId: String(id),
        details: { deviceCode: device.deviceCode, oldName: oldData.name, newName: device.name },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Device updated: ${device.deviceCode} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating device_updated log:", err.message);
    }
  }
  
  res.json({ success: true, data: device });
});

const deleteDevice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const device = await Device.findByPk(id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }
  const deviceInfo = { deviceCode: device.deviceCode, name: device.name };
  await device.destroy();

  // Ghi nhớ thiết bị đã bị xóa để cơ chế zero-touch enrollment không tự thêm lại.
  if (RevokedDevice) {
    await RevokedDevice.upsert({
      deviceCode: deviceInfo.deviceCode,
      deviceName: deviceInfo.name,
      revokedBy: req.user ? req.user.id : null,
      reason: "device_deleted",
      revokedAt: new Date()
    });
  }

  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "device_deleted",
        resourceType: "device",
        resourceId: String(id),
        details: deviceInfo,
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Device deleted: ${deviceInfo.deviceCode} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating device_deleted log:", err.message);
    }
  }
  
  res.json({ success: true, message: "Đã xóa thiết bị thành công" });
});

// Toggle device active status (enable/disable monitoring and alerts)
const toggleDeviceActive = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const device = await Device.findByPk(id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }

  const newActiveStatus = !device.isActive;
  await device.update({ isActive: newActiveStatus });

  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: newActiveStatus ? "device_activated" : "device_deactivated",
        resourceType: "device",
        resourceId: String(id),
        details: { deviceCode: device.deviceCode, name: device.name },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Device ${newActiveStatus ? 'activated' : 'deactivated'}: ${device.deviceCode} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating device_active log:", err.message);
    }
  }

  // Emit event để frontend biết trạng thái thay đổi
  const { emitEvent } = require("../services/socketService");
  emitEvent("device:status", {
    id: device.id,
    deviceCode: device.deviceCode,
    name: device.name,
    isActive: newActiveStatus,
    isOnline: device.isOnline
  });

  res.json({
    success: true,
    message: `Thiết bị đã ${newActiveStatus ? 'bật' : 'tắt'}`,
    data: {
      id: device.id,
      isActive: newActiveStatus
    }
  });
});

// Toggle device connection (set online/offline manually)
const toggleDeviceConnection = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { connect } = req.body; // true = connect, false = disconnect

  const device = await Device.findByPk(id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }

  const newOnlineStatus = connect !== undefined ? connect : !device.isOnline;
  const updateData = {
    isOnline: newOnlineStatus,
    isActive: newOnlineStatus,
    lastStatus: newOnlineStatus ? 'online' : 'offline',
    lastSeenAt: newOnlineStatus ? new Date() : device.lastSeenAt
  };
  
  await device.update(updateData);

  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: newOnlineStatus ? "device_connected" : "device_disconnected",
        resourceType: "device",
        resourceId: String(id),
        details: { deviceCode: device.deviceCode, name: device.name },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Device ${newOnlineStatus ? 'connected' : 'disconnected'}: ${device.deviceCode} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating device_connection log:", err.message);
    }
  }

  // Emit event để frontend biết trạng thái thay đổi
  const { emitEvent } = require("../services/socketService");
  emitEvent("device:status", {
    id: device.id,
    deviceCode: device.deviceCode,
    name: device.name,
    isActive: updateData.isActive !== undefined ? updateData.isActive : device.isActive,
    isOnline: newOnlineStatus,
    lastStatus: newOnlineStatus ? 'online' : 'offline'
  });

  res.json({
    success: true,
    message: `Thiết bị đã ${newOnlineStatus ? 'kết nối' : 'ngắt kết nối'}`,
    data: {
      id: device.id,
      isActive: updateData.isActive !== undefined ? updateData.isActive : device.isActive,
      isOnline: newOnlineStatus,
      lastStatus: newOnlineStatus ? 'online' : 'offline'
    }
  });
});

module.exports = {
  getDevices,
  getDeviceById,
  createDevice,
  updateDevice,
  deleteDevice,
  getDeviceHistory,
  controlDevice,
  toggleDeviceActive,
  toggleDeviceConnection
};
