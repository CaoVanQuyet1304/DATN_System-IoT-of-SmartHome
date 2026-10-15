const { Rule, Device, AuditLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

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
  // Validate that both devices exist
  const triggerDevice = await Device.findByPk(req.body.triggerDeviceId);
  const actionDevice = await Device.findByPk(req.body.actionDeviceId);
  
  if (!triggerDevice || !actionDevice) {
    return res.status(400).json({ 
      success: false, 
      message: "Trigger or action device not found" 
    });
  }
  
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
  
  // Validate devices if they're being changed
  if (req.body.actionDeviceId && req.body.actionDeviceId !== rule.actionDeviceId) {
    const actionDevice = await Device.findByPk(req.body.actionDeviceId);
    if (!actionDevice) {
      return res.status(400).json({ success: false, message: "Action device not found" });
    }
  }
  
  const oldName = rule.name;
  await rule.update(req.body);
  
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
