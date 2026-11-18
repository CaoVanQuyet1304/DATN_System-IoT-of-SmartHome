const { Schedule, Device, AuditLog } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { ErrorTypes } = require("../utils/appError");
const { registerSchedule, removeSchedule } = require("../services/automationService");
const cron = require("node-cron");

async function validateScheduleInput(input, existingSchedule = null) {
  const cronExpression = input.cronExpression ?? existingSchedule?.cronExpression;
  const actionDeviceId = input.actionDeviceId ?? existingSchedule?.actionDeviceId;

  if (!cronExpression || !cron.validate(cronExpression)) {
    throw ErrorTypes.BadRequest("Biểu thức Cron không hợp lệ");
  }

  const device = await Device.findByPk(actionDeviceId);
  if (!device) {
    throw ErrorTypes.BadRequest("Không tìm thấy thiết bị thực hiện lịch trình");
  }
}

const getSchedules = asyncHandler(async (req, res) => {
  const schedules = await Schedule.findAll({
    include: [{ model: Device, as: "device" }],
    order: [["createdAt", "DESC"]]
  });
  res.json({ success: true, data: schedules });
});

const createSchedule = asyncHandler(async (req, res) => {
  await validateScheduleInput(req.body);
  const schedule = await Schedule.create(req.body);
  if (schedule.isActive) {
    registerSchedule(schedule);
  }
  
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
  await validateScheduleInput(req.body, schedule);
  await schedule.update(req.body);
  removeSchedule(schedule.id);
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
