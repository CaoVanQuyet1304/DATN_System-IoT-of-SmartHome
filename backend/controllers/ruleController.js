const { Rule, Device, SensorData, AuditLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { ErrorTypes } = require("../utils/appError");
const { getDeclaredSensorTypes, hasActuators } = require("../utils/deviceAutomation");
const { resetRuleState } = require("../services/automationService");

async function validateRuleDevices(triggerDeviceId, triggerDataType, actionDeviceId) {
  const [triggerDevice, actionDevice] = await Promise.all([
    Device.findByPk(triggerDeviceId),
    Device.findByPk(actionDeviceId)
  ]);

  if (!triggerDevice) {
    throw ErrorTypes.BadRequest("Không tìm thấy thiết bị cảm biến kích hoạt");
  }
  if (!actionDevice || !hasActuators(actionDevice)) {
    throw ErrorTypes.BadRequest("Thiết bị thực hiện phải là thiết bị chấp hành có thể nhận lệnh");
  }

  const declaredTypes = getDeclaredSensorTypes(triggerDevice);
  const isDeclaredSensor = declaredTypes.includes(triggerDataType);
  if (!isDeclaredSensor) {
    const storedSensorData = await SensorData.findOne({
      where: { deviceId: triggerDeviceId, dataType: triggerDataType },
      attributes: ["id"]
    });
    if (!storedSensorData) {
      throw ErrorTypes.BadRequest("Loại dữ liệu kích hoạt không có trên thiết bị cảm biến đã chọn");
    }
  }
}

const getRules = asyncHandler(async (req, res) => {
  const rules = await Rule.findAll({
    include: [
      { model: Device, as: "triggerDevice" },
      { model: Device, as: "actionDevice" }
    ],
    order: [["createdAt", "DESC"]]
  });
  res.json({ success: true, data: rules });
});

const createRule = asyncHandler(async (req, res) => {
  await validateRuleDevices(
    req.body.triggerDeviceId,
    req.body.triggerDataType,
    req.body.actionDeviceId
  );

  const rule = await Rule.create(req.body);
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "rule_created",
        resourceType: "rule",
        resourceId: String(rule.id),
        details: { ruleName: rule.name, triggerDeviceId: rule.triggerDeviceId, actionDeviceId: rule.actionDeviceId },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Rule created: ${rule.name} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating rule_created log:", err.message);
    }
  }
  
  res.status(201).json({ success: true, data: rule });
});

const updateRule = asyncHandler(async (req, res) => {
  const rule = await Rule.findByPk(req.params.id);
  if (!rule) {
    return res.status(404).json({ success: false, message: "Rule not found" });
  }
  
  await validateRuleDevices(
    req.body.triggerDeviceId ?? rule.triggerDeviceId,
    req.body.triggerDataType ?? rule.triggerDataType,
    req.body.actionDeviceId ?? rule.actionDeviceId
  );

  const oldName = rule.name;
  await rule.update(req.body);
  resetRuleState(rule.id);
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "rule_updated",
        resourceType: "rule",
        resourceId: String(req.params.id),
        details: { oldName, newName: rule.name, isActive: rule.isActive },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Rule updated: ${oldName} -> ${rule.name} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating rule_updated log:", err.message);
    }
  }
  
  res.json({ success: true, data: rule });
});

const deleteRule = asyncHandler(async (req, res) => {
  const rule = await Rule.findByPk(req.params.id);
  if (!rule) {
    return res.status(404).json({ success: false, message: "Rule not found" });
  }
  
  const ruleInfo = { ruleName: rule.name, ruleId: rule.id };
  await rule.destroy();
  resetRuleState(rule.id);
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "rule_deleted",
        resourceType: "rule",
        resourceId: String(req.params.id),
        details: ruleInfo,
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Rule deleted: ${ruleInfo.ruleName} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating rule_deleted log:", err.message);
    }
  }
  
  res.json({ success: true, message: "Đã xóa luật" });
});

module.exports = { getRules, createRule, updateRule, deleteRule };
