const { Schedule, Device, AuditLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { registerSchedule, removeSchedule } = require("../services/automationService");

const getSchedules = asyncHandler(async (req, res) => {
  const schedules = await Schedule.findAll({
    include: [{ model: Device, as: "device" }],
    order: [["createdAt", "DESC"]]
  });
  res.json({ success: true, data: schedules });
});

const createSchedule = asyncHandler(async (req, res) => {
  const schedule = await Schedule.create(req.body);
  registerSchedule(schedule);
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "schedule_created",
        resourceType: "schedule",
        resourceId: String(schedule.id),
        details: { scheduleName: schedule.name, cronExpression: schedule.cronExpression, deviceId: schedule.actionDeviceId },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Schedule created: ${schedule.name} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating schedule_created log:", err.message);
    }
  }
  
  res.status(201).json({ success: true, data: schedule });
});

const updateSchedule = asyncHandler(async (req, res) => {
  const schedule = await Schedule.findByPk(req.params.id);
  if (!schedule) {
    return res.status(404).json({ success: false, message: "Schedule not found" });
  }
  
  const oldName = schedule.name;
  const oldActive = schedule.isActive;
  
  // Remove old schedule
  removeSchedule(schedule.id);
  
  // Update and re-register
  await schedule.update(req.body);
  registerSchedule(schedule);
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "schedule_updated",
        resourceType: "schedule",
        resourceId: String(req.params.id),
        details: { oldName, newName: schedule.name, oldActive, newActive: schedule.isActive },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Schedule updated: ${oldName} -> ${schedule.name} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating schedule_updated log:", err.message);
    }
  }
  
  res.json({ success: true, data: schedule });
});

const deleteSchedule = asyncHandler(async (req, res) => {
  const schedule = await Schedule.findByPk(req.params.id);
  if (!schedule) {
    return res.status(404).json({ success: false, message: "Schedule not found" });
  }
  
  const scheduleInfo = { scheduleName: schedule.name, scheduleId: schedule.id };
  await schedule.destroy();
  removeSchedule(req.params.id);
  
  // Audit log
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "schedule_deleted",
        resourceType: "schedule",
        resourceId: String(req.params.id),
        details: scheduleInfo,
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Schedule deleted: ${scheduleInfo.scheduleName} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating schedule_deleted log:", err.message);
    }
  }
  
  res.json({ success: true, message: "Đã xóa lịch trình" });
});

module.exports = { getSchedules, createSchedule, updateSchedule, deleteSchedule };
