const { Op } = require("sequelize");
const { DeviceGroup, DeviceGroupMember, Device, UserDevicePermission, AuditLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { refreshUserAccess } = require("../services/socketService");

const getDeviceGroups = asyncHandler(async (req, res) => {
  const isAdmin = req.user?.role === "admin";
  const groups = await DeviceGroup.findAll({
    where: { isActive: true },
    include: [{
      model: Device,
      as: "devices",
      attributes: ["id", "deviceCode", "name", "location", "deviceType", "isOnline"],
      ...(isAdmin ? {} : {
        where: { id: { [Op.in]: req.accessibleDeviceIds || [] } },
        required: true
      })
    }],
    order: [["sortOrder", "ASC"], ["name", "ASC"]]
  });

  res.json({ success: true, data: groups });
});

const createDeviceGroup = asyncHandler(async (req, res) => {
  const { name, description, color, icon, parentId, sortOrder } = req.body;
  if (!name?.trim()) return res.status(400).json({ success: false, message: "Tên nhóm là bắt buộc" });

  if (parentId) {
    const parent = await DeviceGroup.findByPk(parentId);
    if (!parent) return res.status(404).json({ success: false, message: "Không tìm thấy nhóm cha" });
  }

  const group = await DeviceGroup.create({ name: name.trim(), description, color, icon, parentId: parentId || null, sortOrder: sortOrder || 0 });
  res.status(201).json({ success: true, data: group });
});

const updateDeviceGroup = asyncHandler(async (req, res) => {
  const group = await DeviceGroup.findByPk(req.params.id);
  if (!group) return res.status(404).json({ success: false, message: "Không tìm thấy nhóm thiết bị" });

  const { name, description, color, icon, parentId, sortOrder, isActive } = req.body;
  if (parentId && Number(parentId) === Number(group.id)) return res.status(400).json({ success: false, message: "Nhóm không thể là nhóm cha của chính nó" });

  await group.update({ name: name?.trim() || group.name, description, color, icon, parentId: parentId ?? null, sortOrder, isActive });
  res.json({ success: true, data: group });
});

const deleteDeviceGroup = asyncHandler(async (req, res) => {
  const group = await DeviceGroup.findByPk(req.params.id);
  if (!group) return res.status(404).json({ success: false, message: "Không tìm thấy nhóm thiết bị" });
  await group.destroy();
  res.json({ success: true, message: "Đã xóa nhóm thiết bị" });
});

const setDeviceGroupMembers = asyncHandler(async (req, res) => {
  const { deviceIds } = req.body;
  if (!Array.isArray(deviceIds)) return res.status(400).json({ success: false, message: "deviceIds phải là một danh sách" });

  const group = await DeviceGroup.findByPk(req.params.id);
  if (!group) return res.status(404).json({ success: false, message: "Không tìm thấy nhóm thiết bị" });

  await DeviceGroupMember.destroy({ where: { groupId: group.id } });
  if (deviceIds.length) {
    const validDevices = await Device.findAll({ where: { id: { [Op.in]: deviceIds } }, attributes: ["id"] });
    await DeviceGroupMember.bulkCreate(validDevices.map(device => ({ deviceId: device.id, groupId: group.id })));
  }

  res.json({ success: true, message: "Đã cập nhật thiết bị trong nhóm", data: { groupId: group.id, deviceIds } });
});

const grantDeviceGroupPermission = asyncHandler(async (req, res) => {
  const { userId, groupId, permission } = req.body;
  if (!["view", "control"].includes(permission)) return res.status(400).json({ success: false, message: "Quyền không hợp lệ" });

  const members = await DeviceGroupMember.findAll({ where: { groupId }, attributes: ["deviceId"] });
  if (!members.length) return res.status(404).json({ success: false, message: "Nhóm chưa có thiết bị" });

  for (const member of members) {
    await UserDevicePermission.destroy({ where: { userId, deviceId: member.deviceId } });
    await UserDevicePermission.create({ userId, deviceId: member.deviceId, permission, grantedBy: req.user.id });
  }

  await AuditLog.create({ userId: req.user.id, action: "permission_granted_by_group", resourceType: "device_group", resourceId: String(groupId), details: { targetUserId: userId, permission, deviceCount: members.length }, ipAddress: req.ip });
  await refreshUserAccess(userId).catch(error => console.error(`[Socket] Failed to refresh access for user ${userId}:`, error.message));
  res.json({ success: true, message: `Đã cấp quyền ${permission === "control" ? "điều khiển" : "xem"} cho ${members.length} thiết bị trong nhóm` });
});

const revokeDeviceGroupPermission = asyncHandler(async (req, res) => {
  const { userId, groupId } = req.body;
  const members = await DeviceGroupMember.findAll({ where: { groupId }, attributes: ["deviceId"] });
  if (!members.length) return res.status(404).json({ success: false, message: "Nhóm chưa có thiết bị" });

  await UserDevicePermission.destroy({ where: { userId, deviceId: { [Op.in]: members.map(member => member.deviceId) } } });
  await AuditLog.create({ userId: req.user.id, action: "permission_revoked_by_group", resourceType: "device_group", resourceId: String(groupId), details: { targetUserId: userId, deviceCount: members.length }, ipAddress: req.ip });
  await refreshUserAccess(userId).catch(error => console.error(`[Socket] Failed to refresh access for user ${userId}:`, error.message));
  res.json({ success: true, message: `Đã thu hồi quyền khỏi ${members.length} thiết bị trong nhóm` });
});

module.exports = { getDeviceGroups, createDeviceGroup, updateDeviceGroup, deleteDeviceGroup, setDeviceGroupMembers, grantDeviceGroupPermission, revokeDeviceGroupPermission };
