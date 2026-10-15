const cron = require("node-cron");
const { Rule, Schedule, Device } = require("../models");

let activeSchedules = new Map();

async function initializeAutomation() {
  const schedules = await Schedule.findAll({ where: { isActive: true } });
  schedules.forEach(schedule => {
    registerSchedule(schedule);
  });
  console.log(`[Automation] Đã khởi tạo ${schedules.length} lịch trình`);
}

function registerSchedule(schedule) {
  const { publishDeviceCommand } = require("./mqttService");
  if (activeSchedules.has(schedule.id)) {
    activeSchedules.get(schedule.id).stop();
  }

  const task = cron.schedule(schedule.cronExpression, async () => {
    try {
      const device = await Device.findByPk(schedule.actionDeviceId);
      if (!device) {
        console.warn(`[Automation] Device ${schedule.actionDeviceId} not found for schedule "${schedule.name}"`);
        return;
      }
      
      console.log(`[Automation] Lịch trình "${schedule.name}" kích hoạt thiết bị ${device.deviceCode}`);
      await publishDeviceCommand(device.deviceCode, schedule.actionPayload);
    } catch (error) {
      console.error(`[Automation] Lỗi thực thi lịch trình ${schedule.id}:`, error.message);
    }
  });

  activeSchedules.set(schedule.id, task);
}

function removeSchedule(scheduleId) {
  if (activeSchedules.has(scheduleId)) {
    activeSchedules.get(scheduleId).stop();
    activeSchedules.delete(scheduleId);
  }
}

async function checkRules(triggerDeviceId, dataType, value) {
  const { publishDeviceCommand } = require("./mqttService");
  const rules = await Rule.findAll({
    where: {
      triggerDeviceId,
      triggerDataType: dataType,
      isActive: true
    }
  });

  for (const rule of rules) {
    try {
      // Validate action device exists
      const actionDevice = await Device.findByPk(rule.actionDeviceId);
      if (!actionDevice) {
        console.warn(`[Automation] Action device ${rule.actionDeviceId} not found for rule "${rule.name}"`);
        continue;
      }

      let triggered = false;
      const threshold = Number(rule.threshold);
      const val = Number(value);

      switch (rule.conditionOp) {
        case ">": triggered = val > threshold; break;
        case "<": triggered = val < threshold; break;
        case "==": triggered = val === threshold; break;
        case ">=": triggered = val >= threshold; break;
        case "<=": triggered = val <= threshold; break;
      }

      if (triggered) {
        console.log(`[Automation] Luật "${rule.name}" được kích hoạt! Gửi lệnh đến ${actionDevice.deviceCode}`);
        await publishDeviceCommand(actionDevice.deviceCode, rule.actionPayload);
      }
    } catch (error) {
      console.error(`[Automation] Lỗi xử lý luật ${rule.id}:`, error.message);
    }
  }
}

module.exports = {
  initializeAutomation,
  registerSchedule,
  removeSchedule,
  checkRules
};
